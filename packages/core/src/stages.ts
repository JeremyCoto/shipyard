/** Every stage a job can be in, in pipeline order. */
export const STAGES = [
  "queued",
  "intake",
  "needs_info",
  "spec",
  "build",
  "gate",
  "review",
  "approve",
  "merging",
  "needs_human",
  "merged",
  "rejected",
] as const

/** One of {@link STAGES}. */
export type Stage = (typeof STAGES)[number]

/** Stages a job never leaves. */
export const TERMINAL_STAGES = ["merged", "rejected"] as const satisfies readonly Stage[]

/** A stage a job never leaves. */
export type TerminalStage = (typeof TERMINAL_STAGES)[number]

/** True when the stage is `merged` or `rejected`. */
export function isTerminal(stage: Stage): stage is TerminalStage {
  return stage === "merged" || stage === "rejected"
}

/** Type guard for untrusted input (DB rows, query strings). */
export function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value)
}
