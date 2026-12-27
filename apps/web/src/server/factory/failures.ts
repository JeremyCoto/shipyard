import "server-only"
import {
  agentRunsRepo,
  outboxRepo,
  type AgentRunRow,
  type Database,
  type JobRow,
} from "@shipyard/db"
import { randomUUID } from "node:crypto"
import { retryNeededComment } from "./comments"
import type { FactoryContext } from "./context"
import { toOutbox, type Effect } from "./effects"
import { moveJob } from "./move"

const MAX_ATTEMPTS = 2
// Without a spec there is nothing to build, so these roles wait for a retry instead of escalating.
const RETRY_IN_PLACE = new Set(["intake", "spec_writer"])

export type FailureOutcome = "retried" | "waiting_for_retry" | "escalated" | "ignored"

/**
 * An agent run failed for reasons outside the issue: the runner, GitHub or a broken artifact.
 * The first failure re-dispatches the same role once (ADR-005, section 5.3); a second one hands
 * the job to a person. Call inside a transaction with the job locked.
 */
export async function failRun(
  tx: Database,
  ctx: FactoryContext,
  job: JobRow,
  run: AgentRunRow,
  error: string,
  status: "failed" | "cancelled" = "failed",
): Promise<FailureOutcome> {
  if (run.status === "queued" || run.status === "running") {
    await agentRunsRepo.finish(tx, run.id, { status, error: error.slice(0, 2000) })
  }
  if (run.round !== job.round || !isCurrent(job, run)) return "ignored"

  const step = randomUUID()
  if (run.attempt < MAX_ATTEMPTS) {
    const retry = await agentRunsRepo.create(tx, {
      jobId: job.id,
      round: run.round,
      role: run.role,
      model: run.model,
      attempt: run.attempt + 1,
    })
    const effect: Effect = {
      kind: "dispatch_workflow",
      agentRunId: retry.id,
      role: run.role,
      round: run.round,
      mode: job.stage === "merging" ? "merge" : "normal",
    }
    await outboxRepo.enqueue(tx, toOutbox(job.id, step, [effect]))
    return "retried"
  }

  if (RETRY_IN_PLACE.has(run.role)) {
    const effects: Effect[] = [
      {
        kind: "comment",
        issue: job.issueNumber,
        key: `retry-${step.slice(0, 8)}`,
        body: retryNeededComment(ctx.siteUrl, job.slug, run.role.replace("_", " ")),
      },
      { kind: "add_labels", issue: job.issueNumber, labels: [ctx.config.labels.needs_human] },
    ]
    await outboxRepo.enqueue(tx, toOutbox(job.id, step, effects))
    return "waiting_for_retry"
  }

  await moveJob(tx, ctx, job, {
    to: "needs_human",
    actor: "system",
    evidence: { escalation: { reason: "infra" } },
    payload: { reason: "infra", role: run.role, error: error.slice(0, 500) },
    notice: {
      why: `The ${run.role.replace("_", " ")} run failed twice for reasons outside the issue (the runner or GitHub).`,
      retry: true,
    },
  })
  return "escalated"
}

/** Whether a run still matters to where the job is now. */
export function isCurrent(job: JobRow, run: AgentRunRow): boolean {
  switch (run.role) {
    case "intake":
      return job.stage === "intake"
    case "spec_writer":
      return job.stage === "spec"
    case "builder":
      return job.stage === "build"
    case "gate":
      return job.stage === "gate" || job.stage === "merging"
    case "approver":
      return job.stage === "approve"
    default:
      return job.stage === "review"
  }
}
