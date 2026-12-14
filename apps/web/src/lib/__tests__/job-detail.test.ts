import { describe, expect, it } from "vitest"
import {
  artifactHeadline,
  groupByRound,
  toArtifactViews,
  toRunRows,
  type RunSourceRow,
} from "../job-detail"

describe("artifactHeadline", () => {
  it("picks the first meaningful header value", () => {
    expect(artifactHeadline({ risk: "low", decision: "ACCEPT" })).toBe("ACCEPT")
    expect(artifactHeadline({ verdict: "CHANGES" })).toBe("CHANGES")
    expect(artifactHeadline({ gate: "PASS", commit: "abc" })).toBe("PASS")
    expect(artifactHeadline({ status: "READY" })).toBe("READY")
    expect(artifactHeadline({ decision: "" })).toBeNull()
    expect(artifactHeadline(null)).toBeNull()
    expect(artifactHeadline("ACCEPT")).toBeNull()
  })
})

describe("toArtifactViews and groupByRound", () => {
  it("keeps known kinds and groups them by round", () => {
    const views = toArtifactViews([
      {
        id: "a",
        round: 1,
        kind: "intake",
        contentMd: "x",
        header: { decision: "ACCEPT" },
        summary: ["s"],
        createdAt: "2026-12-02 10:00:00+00",
      },
      {
        id: "b",
        round: 2,
        kind: "checks",
        contentMd: "y",
        header: {},
        summary: null,
        createdAt: "2026-12-02 10:05:00+00",
      },
      {
        id: "c",
        round: 1,
        kind: "mystery",
        contentMd: "z",
        header: {},
        summary: [],
        createdAt: "2026-12-02 10:01:00+00",
      },
    ])
    expect(views.map((v) => [v.id, v.headline, v.summary.length])).toEqual([
      ["a", "ACCEPT", 1],
      ["b", null, 0],
    ])
    expect(
      groupByRound([{ round: 2 }, { round: 1 }, { round: 2 }]).map((g) => [
        g.round,
        g.items.length,
      ]),
    ).toEqual([
      [1, 1],
      [2, 2],
    ])
  })
})

describe("toRunRows", () => {
  const base: RunSourceRow = {
    id: "r",
    round: 1,
    role: "builder",
    model: "claude-opus-5-5",
    status: "succeeded",
    verdict: "READY",
    attempt: 1,
    githubRunUrl: null,
    inputTokens: 10,
    outputTokens: 5,
    cacheReadTokens: 2,
    cacheWriteTokens: 1,
    costUsd: "0.250000",
    durationMs: 90_000,
  }

  it("labels roles, totals tokens and converts units", () => {
    expect(toRunRows([base])[0]).toEqual({
      id: "r",
      round: 1,
      role: "Builder",
      model: "claude-opus-5-5",
      outcome: "READY",
      tokens: 18,
      costUsd: 0.25,
      durationSeconds: 90,
      runUrl: null,
    })
  })

  it("covers scripts, retries, unknown roles and missing values", () => {
    const [gate, retry, odd] = toRunRows([
      { ...base, role: "gate", model: null, verdict: null, status: "running", durationMs: null },
      { ...base, role: "reviewer_ux", attempt: 2 },
      { ...base, role: "mystery", model: null },
    ])
    expect(gate).toMatchObject({
      role: "Gate",
      model: "script",
      outcome: "running",
      durationSeconds: null,
    })
    expect(retry?.role).toBe("UX review (attempt 2)")
    expect(odd).toMatchObject({ role: "mystery", model: "—" })
  })
})
