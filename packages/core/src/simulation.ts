/**
 * Branches of the pipeline the simulated model client can play on purpose, chosen with a
 * `factory:sim:<scenario>` label. Labels are set only by people with triage access (the same trust
 * as the `factory` label), never read from the issue's text.
 */
export const SIMULATION_SCENARIOS = ["gate-fail", "changes", "escalate"] as const
/** One of {@link SIMULATION_SCENARIOS}. */
export type SimulationScenario = (typeof SIMULATION_SCENARIOS)[number]

/** The prefix of a scenario label: `factory:sim:gate-fail`. */
export const SIMULATION_LABEL_PREFIX = "factory:sim:"

/** The first known scenario among an issue's labels, or null when there is none. */
export function simulationScenario(labels: readonly string[]): SimulationScenario | null {
  for (const label of labels) {
    if (!label.startsWith(SIMULATION_LABEL_PREFIX)) continue
    const name = label.slice(SIMULATION_LABEL_PREFIX.length)
    const known = SIMULATION_SCENARIOS.find((s) => s === name)
    if (known) return known
  }
  return null
}
