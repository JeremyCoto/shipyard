import { describe, expect, it } from "vitest"
import { isStage, isTerminal, STAGES, TERMINAL_STAGES } from "./stages"
import { isLegalTransition, nextStages, TRANSITIONS, transitionsToSql } from "./transitions"

const PIPELINE: Record<string, string[]> = {
  queued: ["intake"],
  intake: ["needs_info", "rejected", "spec"],
  needs_info: ["intake", "rejected"],
  spec: ["build", "needs_human"],
  build: ["gate", "needs_human"],
  gate: ["review", "build", "needs_human"],
  review: ["approve", "build", "needs_human"],
  approve: ["merging", "needs_human"],
  merging: ["merged", "needs_human"],
  needs_human: ["build", "rejected"],
}

describe("stages", () => {
  it("has 12 stages and 2 terminals", () => {
    expect(STAGES).toHaveLength(12)
    expect(TERMINAL_STAGES).toEqual(["merged", "rejected"])
    expect(STAGES.filter(isTerminal)).toEqual(["merged", "rejected"])
  })

  it("guards untrusted values", () => {
    expect(isStage("build")).toBe(true)
    expect(isStage("deployed")).toBe(false)
    expect(isStage(3)).toBe(false)
  })
})

describe("transition graph", () => {
  it.each(STAGES.flatMap((from) => STAGES.map((to) => [from, to] as const)))(
    "%s → %s",
    (from, to) => {
      const expected =
        !isTerminal(from) &&
        ((PIPELINE[from] ?? []).includes(to) || to === "merged" || to === "rejected")
      expect(isLegalTransition(from, to)).toBe(expected)
    },
  )

  it("never leaves a terminal stage", () => {
    expect(nextStages("merged")).toEqual([])
    expect(nextStages("rejected")).toEqual([])
  })

  it("lists targets in stage order without duplicates", () => {
    expect(nextStages("intake")).toEqual(["needs_info", "spec", "merged", "rejected"])
    expect(new Set(TRANSITIONS.map((t) => `${t.from}>${t.to}`)).size).toBe(TRANSITIONS.length)
    expect(TRANSITIONS).toHaveLength(38)
  })

  it("renders deterministic SQL containing every edge", () => {
    const sql = transitionsToSql()
    expect(sql).toBe(transitionsToSql())
    for (const t of TRANSITIONS) expect(sql).toContain(`('${t.from}', '${t.to}')`)
    expect(sql).toMatch(/delete from public\.allowed_transitions;/)
  })
})
