import "server-only"
import { agentRunsRepo, jobsRepo, outboxRepo, rateLimitsRepo } from "@shipyard/db"
import { admitQueued } from "../factory/admission"
import type { ExecutorDeps } from "../factory/executor"
import { failRun } from "../factory/failures"
import { processOutbox, type ProcessLog, type ProcessResult } from "../factory/processor"

/** A dispatched run that never called start in this long died before reporting in. */
const NEVER_STARTED_MINUTES = 20
/** An outbox row still processing after this long belongs to a processor that crashed. */
const STUCK_OUTBOX_MINUTES = 10

export interface SweepReport {
  released: number
  timedOut: number
  neverStarted: number
  admitted: number
  outbox: ProcessResult
  /** Rate-limit windows older than a day, deleted so the table stays small. */
  rateLimitsPruned: number
}

/**
 * The once-a-minute safety net (pg_cron → POST /api/internal/sweep): frees stuck outbox rows,
 * fails runs past their timeout or that never started, admits queued jobs, runs the outbox and
 * drops old rate-limit windows.
 */
export async function sweep(deps: ExecutorDeps, log: ProcessLog): Promise<SweepReport> {
  const { ctx } = deps
  const released = await outboxRepo.releaseStuck(ctx.db, STUCK_OUTBOX_MINUTES)

  const timedOut = await agentRunsRepo.listTimedOut(ctx.db, ctx.config.timeouts_minutes)
  const neverStarted = await agentRunsRepo.listNeverStarted(ctx.db, NEVER_STARTED_MINUTES)
  for (const [runs, reason] of [
    [timedOut, "timed out"],
    [neverStarted, "never started"],
  ] as const) {
    for (const stale of runs) {
      await ctx.db.transaction(async (tx) => {
        const job = await jobsRepo.lockById(tx, stale.jobId)
        const run = await agentRunsRepo.lockById(tx, stale.id)
        if (run.status !== "queued" && run.status !== "running") return
        await failRun(tx, ctx, job, run, `the ${run.role.replace("_", " ")} run ${reason}`)
      })
    }
  }

  const { admitted } = await admitQueued(ctx)
  const outbox = await processOutbox(deps, log)
  const rateLimitsPruned = await rateLimitsRepo.prune(ctx.db)
  return {
    released,
    timedOut: timedOut.length,
    neverStarted: neverStarted.length,
    admitted: admitted.length,
    outbox,
    rateLimitsPruned,
  }
}
