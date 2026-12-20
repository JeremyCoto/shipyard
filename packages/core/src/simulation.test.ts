import { describe, expect, it } from "vitest"
import { simulationScenario } from "./simulation"

describe("simulation scenarios", () => {
  it("reads the first known scenario label", () => {
    expect(simulationScenario(["factory", "factory:sim:changes", "factory:sim:gate-fail"])).toBe(
      "changes",
    )
    expect(simulationScenario(["factory:sim:escalate"])).toBe("escalate")
  })

  it("ignores unknown scenarios and other labels", () => {
    expect(simulationScenario(["factory:sim:merge-everything", "bug"])).toBeNull()
    expect(simulationScenario([])).toBeNull()
  })
})
