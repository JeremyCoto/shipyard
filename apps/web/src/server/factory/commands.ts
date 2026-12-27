import "server-only"
import { isTerminal, parseArtifact, reviewerRole, type AgentRole } from "@shipyard/core"
import {
  agentRunsRepo,
  artifactsRepo,
  eventsRepo,
  jobsRepo,
  outboxRepo,
  type Database,
  type JobRow,
} from "@shipyard/db"
import { randomUUID } from "node:crypto"
import { latestEscalation } from "@/lib/waiting"
import type { FactoryContext } from "./context"
import { toOutbox, type Effect } from "./effects"
import { loadEvidence } from "./evidence"
import { moveJob } from "./move"

export type CommandOutcome = "processed" | "ignored"

function humanArtifact(login: string, text: string): string {
  return `AUTHOR: ${login}\n\n${text.trim()}\n`
}

async function storeHuman(
  tx: Database,
  job: JobRow,
  round: number,
  kind: "feedback" | "rejection",
  login: string,
  text: string,
): Promise<void> {
  const markdown = humanArtifact(login, text)
  const parsed = parseArtifact(kind, markdown)
  // A login the contract cannot hold (a bot's) leaves the event as the record instead.
  if (!parsed.ok) return
  await artifactsRepo.upsert(tx, {
    jobId: job.id,
    round,
    kind,
    contentMd: markdown,
    header: parsed.value.header,
    summary: [...parsed.value.summary],
    agentRunId: null,
  })
}

/** Closes a live job: operator command, label removed, issue or PR closed. */
export async function rejectJob(
  ctx: FactoryContext,
  jobId: string,
  actor: string,
  login: string,
  reason: string,
): Promise<CommandOutcome> {
  return ctx.db.transaction(async (tx) => {
    const job = await jobsRepo.lockById(tx, jobId)
    if (isTerminal(job.stage)) return "ignored"
    await storeHuman(tx, job, job.round, "rejection", login, reason)
    await moveJob(tx, ctx, job, {
      to: "rejected",
      actor,
      evidence: { rejection: { reason } },
      payload: { reason },
      notice: { why: reason },
    })
    return "processed"
  })
}

/** `/factory feedback <text>` on a job waiting for a person: one more build round. */
export async function feedbackJob(
  ctx: FactoryContext,
  jobId: string,
  login: string,
  text: string,
): Promise<CommandOutcome> {
  if (text.trim().length === 0) return "ignored"
  return ctx.db.transaction(async (tx) => {
    const job = await jobsRepo.lockById(tx, jobId)
    return job.stage === "needs_human" ? buildAgain(tx, ctx, job, login, text) : "ignored"
  })
}

/** Sends a job waiting for a person back to build, one more round, with the person's words. */
async function buildAgain(
  tx: Database,
  ctx: FactoryContext,
  job: JobRow,
  login: string,
  text: string,
): Promise<CommandOutcome> {
  const markdown = humanArtifact(login, text)
  const parsed = parseArtifact("feedback", markdown)
  if (!parsed.ok) return "ignored"
  const moved = await moveJob(tx, ctx, job, {
    to: "build",
    actor: `human:${login}`,
    evidence: { newFeedback: parsed.value },
    payload: { feedback: text.trim().slice(0, 2000) },
  })
  await storeHuman(tx, moved, moved.round, "feedback", login, text)
  return "processed"
}

const STAGE_ROLE: Partial<Record<JobRow["stage"], AgentRole>> = {
  intake: "intake",
  spec: "spec_writer",
  build: "builder",
  gate: "gate",
  approve: "approver",
}

/**
 * `/factory retry`: starts again whatever the current stage is missing, after a run that failed
 * twice. Stages with a run still in flight are left alone, so a retry never doubles work. A job
 * that was handed to a person because its runs kept failing goes back to build for a new round.
 */
export async function retryJob(
  ctx: FactoryContext,
  jobId: string,
  login: string,
): Promise<CommandOutcome> {
  return ctx.db.transaction(async (tx) => {
    const job = await jobsRepo.lockById(tx, jobId)
    if (job.stage === "needs_human") {
      const escalation = latestEscalation(await eventsRepo.listByJob(tx, job.id))
      if (escalation?.reason !== "infra") return "ignored"
      const role = (escalation.role ?? "agent").replace("_", " ")
      return buildAgain(
        tx,
        ctx,
        job,
        login,
        `Retry after the ${role} run failed twice outside the issue.`,
      )
    }
    const effects = await missingWork(tx, ctx, job)
    if (effects.length === 0) return "ignored"
    effects.push({
      kind: "remove_label",
      issue: job.issueNumber,
      label: ctx.config.labels.needs_human,
    })
    await outboxRepo.enqueue(tx, toOutbox(job.id, randomUUID(), effects))
    return "processed"
  })
}

async function missingWork(tx: Database, ctx: FactoryContext, job: JobRow): Promise<Effect[]> {
  if (job.stage === "merging") return [{ kind: "update_branch" }]
  const roles: AgentRole[] = []
  const single = STAGE_ROLE[job.stage]
  if (single) roles.push(single)
  if (job.stage === "review") {
    const evidence = await loadEvidence(tx, job)
    const done = new Set(
      (evidence.reviews ?? [])
        .filter((r) => r.round === job.round)
        .map((r) => r.artifact.kind.slice("review_".length)),
    )
    for (const kind of evidence.routedReviewers ?? [])
      if (!done.has(kind)) roles.push(reviewerRole(kind))
  }
  const routed = job.routedReviewers as Record<string, string>
  const effects: Effect[] = []
  for (const role of roles) {
    const active = await agentRunsRepo.listActive(tx, job.id, role, job.round)
    if (active.length > 0) continue
    const model = modelFor(ctx, role, routed)
    const run = await agentRunsRepo.create(tx, { jobId: job.id, round: job.round, role, model })
    effects.push({
      kind: "dispatch_workflow",
      agentRunId: run.id,
      role,
      round: job.round,
      mode: "normal",
    })
  }
  return effects
}

function modelFor(
  ctx: FactoryContext,
  role: AgentRole,
  routed: Record<string, string>,
): string | null {
  const { models } = ctx.config
  switch (role) {
    case "intake":
      return models.intake
    case "spec_writer":
      return models.spec
    case "builder":
      return models.builder
    case "approver":
      return models.approver
    case "gate":
      return null
    default:
      return routed[role.slice("reviewer_".length)] ?? null
  }
}
