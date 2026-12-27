import "server-only"
import { jobsRepo, outboxRepo, type OutboxRow } from "@shipyard/db"
import { escalateJob } from "./escalate"
import { fromOutbox } from "./effects"
import { executeEffect, type ExecutorDeps } from "./executor"

export interface ProcessLog {
  info(obj: object, msg: string): void
  error(obj: object, msg: string): void
  warn(obj: object, msg: string): void
}

export interface ProcessResult {
  done: number
  failed: number
  dead: number
}

const BATCH = 25

/**
 * Executes due outbox rows (ADR-004). Rows are claimed with SKIP LOCKED, so the `after()` hook of a
 * request and the minute sweeper can run at once without doing an effect twice.
 */
export async function processOutbox(deps: ExecutorDeps, log: ProcessLog): Promise<ProcessResult> {
  const result: ProcessResult = { done: 0, failed: 0, dead: 0 }
  const rows = await outboxRepo.claimDue(deps.ctx.db, BATCH)
  for (const row of rows) {
    const outcome = await processRow(deps, log, row)
    result[outcome] += 1
  }
  return result
}

async function processRow(
  deps: ExecutorDeps,
  log: ProcessLog,
  row: OutboxRow,
): Promise<keyof ProcessResult> {
  const { db } = deps.ctx
  try {
    const effect = fromOutbox(row.kind, row.payload)
    const job = row.jobId ? await jobsRepo.findById(db, row.jobId) : undefined
    await executeEffect(deps, effect, job)
    await outboxRepo.markDone(db, row.id)
    log.info({ outboxId: row.id, kind: row.kind, jobId: row.jobId }, "outbox effect done")
    return "done"
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = await outboxRepo.markFailed(db, row, message)
    if (status === "failed") {
      log.warn(
        {
          outboxId: row.id,
          kind: row.kind,
          jobId: row.jobId,
          attempts: row.attempts,
          err: message,
        },
        "outbox effect failed, will retry",
      )
      return "failed"
    }
    log.error(
      { outboxId: row.id, kind: row.kind, jobId: row.jobId, err: message },
      "outbox effect is dead",
    )
    if (row.jobId) {
      await escalateJob(
        deps.ctx,
        row.jobId,
        "outbox_dead",
        `A GitHub action (${row.kind.replace("_", " ")}) kept failing, so the factory stopped. An operator can retry it.`,
      ).catch((escalationError: unknown) => {
        log.error(
          { jobId: row.jobId, err: String(escalationError) },
          "could not escalate after a dead effect",
        )
      })
    }
    return "dead"
  }
}
