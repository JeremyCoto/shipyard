import "server-only"
import { runBudgetUsd } from "@shipyard/core"
import { agentRunsRepo, settingsRepo, type Database } from "@shipyard/db"

/**
 * True once real jobs have spent the lifetime cap (ADR-012). Unlike the daily budget it never
 * resets: only an operator raising or clearing `total_budget_usd` lifts it.
 */
export async function spendCapReached(db: Database): Promise<boolean> {
  const { totalBudgetUsd } = await settingsRepo.get(db)
  if (totalBudgetUsd === null) return false
  return (await agentRunsRepo.spendTotal(db)) >= totalBudgetUsd
}

/** Midnight UTC of the given instant's day: the daily budget resets then. */
export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

/** What the next model run may spend, so runs in flight together stay under both caps. */
export async function runBudgetFor(db: Database, now: Date = new Date()): Promise<number> {
  const [settings, spentTotalUsd, spentTodayUsd] = await Promise.all([
    settingsRepo.get(db),
    agentRunsRepo.spendTotal(db),
    agentRunsRepo.spendSince(db, startOfUtcDay(now)),
  ])
  return runBudgetUsd({
    totalCapUsd: settings.totalBudgetUsd,
    spentTotalUsd,
    dailyCapUsd: settings.dailyBudgetUsd,
    spentTodayUsd,
    concurrency: settings.concurrency,
  })
}
