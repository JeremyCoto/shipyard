/** Upper bound on one model run's spend, whatever the caps leave (ADR-012). */
export const MAX_RUN_BUDGET_USD = 1

export interface RunBudgetInput {
  /** The operator's lifetime cap, or null for none. */
  readonly totalCapUsd: number | null
  readonly spentTotalUsd: number
  readonly dailyCapUsd: number
  readonly spentTodayUsd: number
  /** How many runs can be in flight at once. */
  readonly concurrency: number
}

/**
 * The most one model run may spend. What is left under each cap is shared among the runs that can
 * be in flight, so even runs started at the same moment cannot carry spend past either cap.
 */
export function runBudgetUsd(input: RunBudgetInput): number {
  const slots = Math.max(1, input.concurrency)
  const lifetimeLeft =
    input.totalCapUsd === null ? Infinity : input.totalCapUsd - input.spentTotalUsd
  const todayLeft = input.dailyCapUsd - input.spentTodayUsd
  const share = Math.min(MAX_RUN_BUDGET_USD, lifetimeLeft / slots, todayLeft / slots)
  // Whole cents, rounded down, with a nudge so 0.4 is not read as 0.39999.
  return share <= 0 ? 0 : Math.floor(share * 100 + 1e-6) / 100
}
