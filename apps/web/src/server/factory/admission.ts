import "server-only"
import { agentRunsRepo, jobsRepo, settingsRepo, type Database } from "@shipyard/db"
import type { FactoryContext } from "./context"
import { spendCapReached } from "./budget"
import { moveJob } from "./move"

export type WaitReason = "paused" | "spend_cap" | "budget" | "capacity"

export interface AdmissionResult {
  admitted: string[]
  /** Why queued jobs are still waiting, or null when the queue is empty or all were admitted. */
  waitingFor: WaitReason | null
}

/** Midnight UTC: the daily budget resets then. */
export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

/**
 * Moves the oldest queued jobs into intake while the kill switch is off, total and today's spend
 * are under their caps and a concurrency slot is free (ADR-012). An advisory lock serialises admissions, so two
 * webhooks arriving together cannot both take the last slot.
 */
export async function admitQueued(
  ctx: FactoryContext,
  now: Date = new Date(),
): Promise<AdmissionResult> {
  return ctx.db.transaction(async (tx) => {
    await settingsRepo.lockAdmission(tx)
    const queued = await jobsRepo.listQueued(tx, 50)
    if (queued.length === 0) return { admitted: [], waitingFor: null }

    const waitingFor = await admissionBlocker(tx, now)
    if (waitingFor !== null) return { admitted: [], waitingFor }

    const settings = await settingsRepo.get(tx)
    const free = Math.max(0, settings.concurrency - (await jobsRepo.countActive(tx)))
    const admitted: string[] = []
    for (const job of queued.slice(0, free)) {
      const locked = await jobsRepo.lockById(tx, job.id)
      if (locked.stage !== "queued") continue
      await moveJob(tx, ctx, locked, {
        to: "intake",
        actor: "system",
        evidence: { admission: { allowed: true } },
      })
      admitted.push(job.id)
    }
    return { admitted, waitingFor: queued.length > admitted.length ? "capacity" : null }
  })
}

/** What keeps new jobs out right now (kill switch, total or daily spend), or null. */
export async function admissionBlocker(
  db: Database,
  now: Date = new Date(),
): Promise<Exclude<WaitReason, "capacity"> | null> {
  const settings = await settingsRepo.get(db)
  if (settings.paused) return "paused"
  if (await spendCapReached(db)) return "spend_cap"
  const spent = await agentRunsRepo.spendSince(db, startOfUtcDay(now))
  return spent >= settings.dailyBudgetUsd ? "budget" : null
}
