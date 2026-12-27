import "server-only"
import {
  PUSH_ENVIRONMENT,
  simulationScenario,
  type SimulationScenario,
  estimateCostUsd,
  parseArtifact,
  reviewArtifactKind,
  type AgentRole,
  type ArtifactKind,
  type ReviewerKind,
} from "@shipyard/core"
import { agentRunsRepo, artifactsRepo, jobsRepo, type AgentRunRow, type JobRow } from "@shipyard/db"
import type { IssueThread, PushToken } from "@shipyard/github"
import { z } from "zod"
import type { RunnerIdentity } from "../oidc/runner-token"
import { advance } from "./advance"
import { runBudgetFor } from "./budget"
import type { FactoryContext } from "./context"
import { failRun, isCurrent } from "./failures"

export type RunnerResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: 403 | 404 | 409 | 422; code: string; message: string }

const refuse = (status: 403 | 404 | 409 | 422, code: string, message: string) =>
  ({ ok: false, status, code, message }) as const

const ARTIFACT_MAX_CHARS = 200_000

export const completeSchema = z.object({
  status: z.enum(["succeeded", "failed"]),
  artifact: z.string().max(ARTIFACT_MAX_CHARS).optional(),
  headSha: z
    .string()
    .regex(/^[0-9a-f]{40}$/)
    .optional(),
  costUsd: z.number().min(0).max(1000).optional(),
  durationMs: z.number().int().min(0).optional(),
  usage: z
    .object({
      inputTokens: z.number().int().min(0),
      outputTokens: z.number().int().min(0),
      cacheReadTokens: z.number().int().min(0),
      cacheWriteTokens: z.number().int().min(0),
    })
    .optional(),
  error: z.string().max(4000).optional(),
  /** Which model client answered; `fake` means no model was called. */
  client: z.enum(["fake", "claude"]).optional(),
})

export type CompleteReport = z.infer<typeof completeSchema>

/** Recorded as the model of a run the simulated client answered. */
const SIMULATED_MODEL = "simulated"

/** The artifact a role writes; the gate writes merge checks while the job is merging. */
function artifactKindFor(role: AgentRole, stage: JobRow["stage"]): ArtifactKind {
  switch (role) {
    case "intake":
      return "intake"
    case "spec_writer":
      return "spec"
    case "builder":
      return "build"
    case "gate":
      return stage === "merging" ? "merge_checks" : "checks"
    case "approver":
      return "decision"
    default:
      return reviewArtifactKind(role.slice("reviewer_".length) as ReviewerKind)
  }
}

function ownsRun(run: AgentRunRow, identity: RunnerIdentity) {
  return run.githubRunId !== null && run.githubRunId === identity.runId
}

export interface PushGrant extends PushToken {
  readonly repository: string
  readonly branch: string
}

/**
 * Hands the builder run a token that can push its branch (ADR-015). Only the push job of the
 * running builder gets one: bound to this very Actions run, in the push environment (never the job
 * where the agent ran), in the job's current round, and only for its factory branch.
 */
export async function grantPush(
  ctx: FactoryContext,
  agentRunId: string,
  identity: RunnerIdentity,
  mint: () => Promise<PushToken>,
): Promise<RunnerResult<PushGrant>> {
  const run = await agentRunsRepo.findById(ctx.db, agentRunId)
  if (!run) return refuse(404, "run_not_found", "No such agent run")
  if (!ownsRun(run, identity))
    return refuse(409, "run_bound_elsewhere", "This agent run belongs to another workflow run")
  if (run.role !== "builder") return refuse(409, "not_a_builder", "Only the builder may push")
  if (run.status !== "running") return refuse(409, "run_finished", `This run is ${run.status}`)
  if (identity.environment !== PUSH_ENVIRONMENT)
    return refuse(403, "not_push_job", `Only the ${PUSH_ENVIRONMENT} job may push`)
  const job = await jobsRepo.findById(ctx.db, run.jobId)
  if (!job?.branch?.startsWith("factory/") || job.round !== run.round)
    return refuse(409, "stale_run", "This run no longer owns the job's branch")
  const token = await mint()
  return {
    ok: true,
    value: {
      ...token,
      repository: `${ctx.repository.owner}/${ctx.repository.name}`,
      branch: job.branch,
    },
  }
}

/** Binds the run to the Actions run that started it; any other run is refused from then on. */
export async function startRun(
  ctx: FactoryContext,
  agentRunId: string,
  identity: RunnerIdentity,
): Promise<RunnerResult<{ role: AgentRole; round: number }>> {
  return ctx.db.transaction(async (tx) => {
    const found = await agentRunsRepo.findById(tx, agentRunId)
    if (!found) return refuse(404, "run_not_found", "No such agent run")
    const run = await agentRunsRepo.lockById(tx, agentRunId)
    if (run.status !== "queued" && run.status !== "running") {
      return refuse(409, "run_finished", `This run is already ${run.status}`)
    }
    if (run.githubRunId !== null && !ownsRun(run, identity)) {
      return refuse(
        409,
        "run_bound_elsewhere",
        "Another workflow run already started this agent run",
      )
    }
    await agentRunsRepo.markRunning(tx, run.id, { runId: identity.runId, runUrl: identity.runUrl })
    return { ok: true, value: { role: run.role, round: run.round } }
  })
}

export interface RunContext {
  run: {
    id: string
    role: AgentRole
    round: number
    model: string | null
    mode: "normal" | "merge"
    artifactKind: ArtifactKind
    /** The most this run's model calls may spend (ADR-012); the gate runs scripts and gets 0. */
    budgetUsd: number
  }
  job: {
    id: string
    slug: string
    issueNumber: number
    issueTitle: string
    issueUrl: string
    issueAuthor: string
    branch: string | null
    baseBranch: string
    round: number
    maxRounds: number
    risk: string | null
    surfaces: string[]
    prNumber: number | null
    headSha: string | null
  }
  /** What people wrote on the issue. Untrusted: agents read it as quoted data (ADR-011). */
  issue: IssueThread
  artifacts: { kind: string; round: number; markdown: string }[]
  config: {
    protectedPaths: string[]
    timeoutMinutes: number
  }
  /** The branch a simulated run plays, from a `factory:sim:*` label; ignored by the real client. */
  simulation: { scenario: SimulationScenario | null }
}

/** What a started run needs to do its work. Only the Actions run that started it may ask. */
export async function runContext(
  ctx: FactoryContext,
  agentRunId: string,
  identity: RunnerIdentity,
  readThread: (issue: number) => Promise<IssueThread>,
): Promise<RunnerResult<RunContext>> {
  const run = await agentRunsRepo.findById(ctx.db, agentRunId)
  if (!run) return refuse(404, "run_not_found", "No such agent run")
  if (!ownsRun(run, identity) || run.status !== "running") {
    return refuse(409, "run_not_started_here", "Call start from this workflow run first")
  }
  const job = await jobsRepo.findById(ctx.db, run.jobId)
  if (!job) return refuse(404, "job_not_found", "No such job")
  const [artifacts, issue, budgetUsd] = await Promise.all([
    artifactsRepo.listByJob(ctx.db, job.id),
    readThread(job.issueNumber),
    run.role === "gate" ? 0 : runBudgetFor(ctx.db),
  ])
  return {
    ok: true,
    value: {
      run: {
        id: run.id,
        role: run.role,
        round: run.round,
        model: run.model,
        mode: job.stage === "merging" ? "merge" : "normal",
        artifactKind: artifactKindFor(run.role, job.stage),
        budgetUsd,
      },
      job: {
        id: job.id,
        slug: job.slug,
        issueNumber: job.issueNumber,
        issueTitle: job.issueTitle,
        issueUrl: job.issueUrl,
        issueAuthor: job.issueAuthor,
        branch: job.branch,
        baseBranch: ctx.repository.defaultBranch,
        round: job.round,
        maxRounds: job.maxRounds,
        risk: job.risk,
        surfaces: job.surfaces,
        prNumber: job.prNumber,
        headSha: job.headSha,
      },
      issue,
      artifacts: artifacts.map((a) => ({ kind: a.kind, round: a.round, markdown: a.contentMd })),
      config: {
        protectedPaths: ctx.config.protected_paths,
        timeoutMinutes: ctx.config.timeouts_minutes[run.role],
      },
      simulation: { scenario: simulationScenario(issue.labels) },
    },
  }
}

export type CompleteOutcome =
  "advanced" | "waiting" | "already_completed" | "stale" | "failure_recorded"

function costOf(ctx: FactoryContext, model: string | null, report: CompleteReport): number {
  if (report.costUsd !== undefined) return report.costUsd
  const price = model ? ctx.config.prices_usd_per_mtok[model] : undefined
  return report.usage && price ? estimateCostUsd(report.usage, price) : 0
}

/**
 * Records a run's result and moves the job on, in one transaction (section 5.3, step 6).
 * Idempotent: a repeated call for a finished run changes nothing.
 */
export async function completeRun(
  ctx: FactoryContext,
  agentRunId: string,
  identity: RunnerIdentity,
  report: CompleteReport,
): Promise<RunnerResult<{ outcome: CompleteOutcome; stage: string }>> {
  return ctx.db.transaction(async (tx) => {
    const found = await agentRunsRepo.findById(tx, agentRunId)
    if (!found) return refuse(404, "run_not_found", "No such agent run")
    // Job before run: every path that touches both locks in this order.
    const job = await jobsRepo.lockById(tx, found.jobId)
    const run = await agentRunsRepo.lockById(tx, agentRunId)
    if (run.status !== "queued" && run.status !== "running") {
      return { ok: true, value: { outcome: "already_completed", stage: job.stage } }
    }
    if (!ownsRun(run, identity))
      return refuse(409, "run_not_started_here", "Call start from this workflow run first")
    // A build counts only once it is pushed, so only the push job may report one as succeeded.
    if (
      run.role === "builder" &&
      report.status === "succeeded" &&
      identity.environment !== PUSH_ENVIRONMENT
    )
      return refuse(403, "not_push_job", `Only the ${PUSH_ENVIRONMENT} job may report a build`)

    const usage = report.usage ?? {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    }
    // The simulated client calls no model: its runs say so and cost nothing, whatever was routed.
    const simulated = report.client === "fake" && run.model !== null
    const costUsd = simulated ? 0 : costOf(ctx, run.model, report)
    const durationMs = report.durationMs ?? null
    const answered = simulated ? { model: SIMULATED_MODEL } : {}

    if (report.status === "failed" || report.artifact === undefined) {
      await agentRunsRepo.finish(tx, run.id, {
        status: "failed",
        ...usage,
        costUsd,
        durationMs,
        ...answered,
        error: report.error ?? "no artifact",
      })
      await jobsRepo.refreshCost(tx, job.id)
      await failRun(
        tx,
        ctx,
        job,
        { ...run, status: "failed" },
        report.error ?? "the run reported no artifact",
      )
      return {
        ok: true,
        value: {
          outcome: "failure_recorded",
          stage: (await jobsRepo.findById(tx, job.id))?.stage ?? job.stage,
        },
      }
    }

    const kind = artifactKindFor(run.role, job.stage)
    const parsed = parseArtifact(kind, report.artifact)
    if (!parsed.ok) {
      await agentRunsRepo.finish(tx, run.id, {
        status: "failed",
        ...usage,
        costUsd,
        durationMs,
        ...answered,
        error: parsed.error.message,
      })
      await jobsRepo.refreshCost(tx, job.id)
      await failRun(tx, ctx, job, { ...run, status: "failed" }, parsed.error.message)
      return {
        ok: true,
        value: {
          outcome: "failure_recorded",
          stage: (await jobsRepo.findById(tx, job.id))?.stage ?? job.stage,
        },
      }
    }

    const artifact = parsed.value
    const verdict = verdictOf(artifact.header)
    await agentRunsRepo.finish(tx, run.id, {
      status: "succeeded",
      verdict,
      ...usage,
      costUsd,
      durationMs,
      ...answered,
    })
    await artifactsRepo.upsert(tx, {
      jobId: job.id,
      round: run.round,
      kind,
      contentMd: report.artifact,
      header: artifact.header,
      summary: [...artifact.summary],
      agentRunId: run.id,
    })
    await jobsRepo.refreshCost(tx, job.id)

    // A run that finished after its job moved on is kept for the record but moves nothing.
    if (run.round !== job.round || !isCurrent(job, run)) {
      return { ok: true, value: { outcome: "stale", stage: job.stage } }
    }
    const moved = await advance(tx, ctx, job, run, artifact, report.artifact, report.headSha)
    return {
      ok: true,
      value: { outcome: moved.stage === job.stage ? "waiting" : "advanced", stage: moved.stage },
    }
  })
}

function verdictOf(header: object): string | null {
  for (const key of ["decision", "status", "gate", "verdict"] as const) {
    const value = (header as Record<string, unknown>)[key]
    if (typeof value === "string") return value
  }
  return null
}
