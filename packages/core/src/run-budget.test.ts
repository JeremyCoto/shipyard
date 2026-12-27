import { describe, expect, it } from "vitest"
import { MAX_RUN_BUDGET_USD, runBudgetUsd } from "./run-budget"

const roomy = { totalCapUsd: 5, spentTotalUsd: 0, dailyCapUsd: 5, spentTodayUsd: 0, concurrency: 2 }

describe("runBudgetUsd", () => {
  it("gives a run the per-run ceiling while there is plenty left", () => {
    expect(runBudgetUsd(roomy)).toBe(MAX_RUN_BUDGET_USD)
  })

  it("shares what is left of the lifetime cap among the runs that can be in flight", () => {
    expect(runBudgetUsd({ ...roomy, spentTotalUsd: 4.2 })).toBe(0.4)
  })

  it("never lets in-flight runs together pass either cap", () => {
    for (const spent of [0, 1.37, 3.99, 4.5, 4.99]) {
      for (const concurrency of [1, 2, 3, 5]) {
        const share = runBudgetUsd({ ...roomy, spentTotalUsd: spent, concurrency })
        expect(spent + share * concurrency).toBeLessThanOrEqual(5 + 1e-9)
      }
    }
    const today = runBudgetUsd({ ...roomy, totalCapUsd: null, dailyCapUsd: 2, spentTodayUsd: 1.5 })
    expect(today).toBe(0.25)
  })

  it("rounds down to whole cents and is zero once a cap is spent", () => {
    expect(runBudgetUsd({ ...roomy, spentTotalUsd: 4.333, concurrency: 1 })).toBe(0.66)
    expect(runBudgetUsd({ ...roomy, spentTotalUsd: 5 })).toBe(0)
    expect(runBudgetUsd({ ...roomy, spentTodayUsd: 7 })).toBe(0)
  })

  it("treats no lifetime cap as no limit from it", () => {
    expect(runBudgetUsd({ ...roomy, totalCapUsd: null, spentTotalUsd: 100 })).toBe(1)
  })
})
