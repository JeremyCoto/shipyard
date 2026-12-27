import "server-only"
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
