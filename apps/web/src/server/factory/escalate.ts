import "server-only"
import { isLegalTransition, type EscalationReason } from "@shipyard/core"
import { jobsRepo, type Database } from "@shipyard/db"
import type { FactoryContext } from "./context"
import { moveJob } from "./move"

/**
 * Hands a job to a person for a reason outside the issue (infra, timeout, a dead effect). Stages
 * without a needs_human edge (queued, intake, needs_info) and finished jobs are left as they are.
 * Opens its own transaction.
 */
export async function escalateJob(
  ctx: FactoryContext,
  jobId: string,
  reason: EscalationReason,
  why: string,
): Promise<boolean> {
  return ctx.db.transaction(async (tx: Database) => {
    const job = await jobsRepo.lockById(tx, jobId)
    if (!isLegalTransition(job.stage, "needs_human")) return false
    await moveJob(tx, ctx, job, {
      to: "needs_human",
      actor: "system",
      evidence: { escalation: { reason } },
      payload: { reason },
      notice: { why },
    })
    return true
  })
}
