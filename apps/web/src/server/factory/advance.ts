import "server-only"
import {
  autoMergeMaxRisk,
  mergeVerdict,
  route,
  SURFACES,
  type Artifact,
  type ChecksArtifact,
  type Surface,
} from "@shipyard/core"
import { jobsRepo, outboxRepo, type AgentRunRow, type Database, type JobRow } from "@shipyard/db"
import { randomUUID } from "node:crypto"
import type { FactoryContext } from "./context"
import { toOutbox, type Effect } from "./effects"
import { loadEvidence } from "./evidence"
import { moveJob } from "./move"
import { firstParagraph, section } from "./sections"

const actorOf = (run: AgentRunRow) => `agent:${run.role}`

async function enqueue(tx: Database, job: JobRow, effects: Effect[]) {
  await outboxRepo.enqueue(tx, toOutbox(job.id, randomUUID(), effects))
}

function gateCheck(checks: ChecksArtifact, merge: boolean): Effect {
  const pass = checks.header.gate === "PASS"
  const label = merge ? "Merge gate" : "Gate"
  return {
    kind: "check_run",
    sha: checks.header.commit,
    conclusion: pass ? "success" : "failure",
    title: `${label} ${pass ? "passed" : "failed"}`,
    summary: checks.summary.map((line) => `- ${line}`).join("\n"),
  }
}

/**
 * Applies a finished run's artifact to its job: the next move, or nothing while sibling reviewers
 * are still out. Call inside a transaction with the job locked, after the artifact is stored.
 */
export async function advance(
  tx: Database,
  ctx: FactoryContext,
  job: JobRow,
  run: AgentRunRow,
  artifact: Artifact,
  markdown: string,
  headSha: string | undefined,
): Promise<JobRow> {
  const actor = actorOf(run)
  switch (artifact.kind) {
    case "intake": {
      const { decision, risk, surfaces, rescoped } = artifact.header
      if (decision === "ACCEPT") {
        const routing = route(risk, surfaces, ctx.config)
        const routed = await jobsRepo.update(tx, job.id, {
          risk,
          surfaces,
          rescoped,
          routedReviewers: routing.reviewers,
        })
        return moveJob(tx, ctx, routed, { to: "spec", actor })
      }
      if (decision === "NEEDS-INFO") {
        return moveJob(tx, ctx, job, {
          to: "needs_info",
          actor,
          notice: { why: "", questions: artifact.questions },
        })
      }
      return moveJob(tx, ctx, job, {
        to: "rejected",
        actor,
        notice: {
          why: firstParagraph(markdown, "Why") || (artifact.summary[0] ?? "Not taken on."),
        },
      })
    }
    case "spec":
      return moveJob(tx, ctx, job, { to: "build", actor })
    case "build": {
      if (artifact.header.status === "BLOCKED") {
        return moveJob(tx, ctx, job, {
          to: "needs_human",
          actor,
          notice: {
            why: `The builder is blocked: ${firstParagraph(markdown, "Blocked") || "see the build report."}`,
          },
        })
      }
      const withHead = headSha ? await jobsRepo.update(tx, job.id, { headSha }) : job
      return moveJob(tx, ctx, withHead, { to: "gate", actor })
    }
    case "checks": {
      await enqueue(tx, job, [gateCheck(artifact, false)])
      if (artifact.header.gate === "PASS") return moveJob(tx, ctx, job, { to: "review", actor })
      if (job.round < job.maxRounds) return moveJob(tx, ctx, job, { to: "build", actor })
      return moveJob(tx, ctx, job, {
        to: "needs_human",
        actor,
        notice: { why: `The gate still fails after ${String(job.round)} rounds.` },
      })
    }
    case "merge_checks": {
      if (artifact.header.gate === "PASS") {
        await enqueue(tx, job, [
          gateCheck(artifact, true),
          { kind: "merge", sha: artifact.header.commit },
        ])
        return job
      }
      await enqueue(tx, job, [gateCheck(artifact, true)])
      return moveJob(tx, ctx, job, {
        to: "needs_human",
        actor,
        notice: { why: "The branch passed review but fails the gate once main is merged into it." },
      })
    }
    case "review_code":
    case "review_security":
    case "review_ux":
    case "review_ui":
      return afterReview(tx, ctx, job, actor)
    case "decision": {
      if (artifact.header.decision === "APPROVE") {
        const verdict = mergeVerdict(
          { risk: job.risk ?? "high", surfaces: surfacesOf(job) },
          autoMergeMaxRisk(ctx.config),
        )
        if (verdict.allowed) return moveJob(tx, ctx, job, { to: "merging", actor })
        // The approver would merge it, but the policy keeps this kind of change for a person.
        return moveJob(tx, ctx, job, {
          to: "needs_human",
          actor: "system",
          evidence: { escalation: { reason: "policy" } },
          payload: { reason: "policy", policy: verdict.reason },
          notice: {
            why: `The approver approved it, but it waits for a person: ${verdict.why}`,
            question: "Every check and review passed. Merge the pull request, or ask for changes?",
          },
        })
      }
      return moveJob(tx, ctx, job, {
        to: "needs_human",
        actor,
        notice: {
          why: firstParagraph(markdown, "Why") || "The approver escalated this change.",
          question: section(markdown, "For the human") || null,
        },
      })
    }
    case "feedback":
    case "rejection":
      return job
  }
}

async function afterReview(
  tx: Database,
  ctx: FactoryContext,
  job: JobRow,
  actor: string,
): Promise<JobRow> {
  const evidence = await loadEvidence(tx, job)
  const current = (evidence.reviews ?? []).filter((r) => r.round === job.round)
  const routed = evidence.routedReviewers ?? []
  const done = new Set(current.map((r) => r.artifact.kind.slice("review_".length)))
  if (!routed.every((kind) => done.has(kind))) return job

  const changes = current.filter((r) => r.artifact.header.verdict === "CHANGES")
  if (changes.length === 0) return moveJob(tx, ctx, job, { to: "approve", actor })
  if (job.round < job.maxRounds) return moveJob(tx, ctx, job, { to: "build", actor })
  const who = changes.map((r) => r.artifact.kind.slice("review_".length)).join(", ")
  return moveJob(tx, ctx, job, {
    to: "needs_human",
    actor,
    notice: { why: `Reviewers (${who}) still ask for changes after ${String(job.round)} rounds.` },
  })
}

/** The job's stored surfaces, keeping only the ones core knows. */
function surfacesOf(job: Pick<JobRow, "surfaces">): Surface[] {
  return SURFACES.filter((surface) => job.surfaces.includes(surface))
}
