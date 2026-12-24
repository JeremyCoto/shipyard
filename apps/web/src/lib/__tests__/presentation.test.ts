import { STAGES, type Stage } from "@shipyard/core"
import { describe, expect, it } from "vitest"
import {
  elapsedSeconds,
  formatAgo,
  formatClockInZone,
  formatDuration,
  formatInZone,
  formatUntil,
  formatExact,
  formatPercent,
  formatUsd,
  shortSha,
} from "../format"
import { METRIC_FORMATTERS } from "../metric-format"
import { nodeOf, pipelineState } from "../pipeline"
import {
  BOARD_COLUMNS,
  cardStageBadge,
  columnOf,
  STAGE_HINT,
  STAGE_LABEL,
  stageTone,
  summarizeLine,
  waitingOnPerson,
} from "../stages"
import type { JobCardView, RoundChip } from "../view-models"

function job(stage: Stage, chips: RoundChip[] = []): JobCardView {
  return {
    id: stage,
    slug: `001-${stage}`,
    issueNumber: 1,
    issueTitle: stage,
    issueUrl: "https://example.com",
    issueAuthor: "octocat",
    stage,
    risk: "low",
    surfaces: [],
    round: 1,
    maxRounds: 3,
    prUrl: null,
    previewUrl: null,
    costUsd: 0,
    isSample: false,
    queuedAt: "2026-12-01T00:00:00Z",
    finishedAt: null,
    updatedAt: "2026-12-01T00:00:00Z",
    chips,
  }
}

describe("stages", () => {
  it("puts every stage in exactly one board column, with a label and a hint", () => {
    for (const stage of STAGES) {
      expect(
        BOARD_COLUMNS.filter((c) => (c.stages as readonly Stage[]).includes(stage)),
      ).toHaveLength(1)
      expect(STAGE_LABEL[stage]).toBeTruthy()
      expect(STAGE_HINT[stage].length).toBeGreaterThan(10)
    }
    expect(columnOf("needs_info")).toBe("intake")
    expect(columnOf("merging")).toBe("approve")
    expect(columnOf("rejected")).toBe("done")
  })

  it("maps stages to tones", () => {
    expect(stageTone("queued")).toBe("idle")
    expect(stageTone("build")).toBe("running")
    expect(stageTone("needs_info")).toBe("human")
    expect(stageTone("needs_human")).toBe("human")
    expect(stageTone("merged")).toBe("merged")
    expect(stageTone("rejected")).toBe("rejected")
  })
})

describe("cardStageBadge", () => {
  it("spells out the stages a column groups with others", () => {
    expect(cardStageBadge("needs_info")).toBe("needs_info")
    expect(cardStageBadge("queued")).toBe("queued")
    expect(cardStageBadge("merging")).toBe("merging")
    expect(cardStageBadge("merged")).toBe("merged")
    expect(cardStageBadge("rejected")).toBe("rejected")
  })

  it("stays quiet when the column already names the stage", () => {
    for (const stage of [
      "intake",
      "spec",
      "build",
      "gate",
      "review",
      "approve",
      "needs_human",
    ] as const) {
      expect(cardStageBadge(stage)).toBeNull()
    }
  })
})

describe("waitingOnPerson", () => {
  it("keeps only the jobs paused for a human answer, in their order", () => {
    const jobs = STAGES.map((stage, i) => ({ id: String(i), stage }))
    expect(waitingOnPerson(jobs).map((j) => j.stage)).toEqual(
      STAGES.filter((s) => s === "needs_info" || s === "needs_human"),
    )
    expect(waitingOnPerson([])).toEqual([])
  })
})

describe("summarizeLine", () => {
  it("splits the line into working, queued, waiting and merged, and finds the last move", () => {
    const at = (stage: Stage, updatedAt: string) => ({ stage, updatedAt })
    const summary = summarizeLine([
      at("build", "2026-12-01T10:00:00Z"),
      at("queued", "2026-12-01T09:00:00Z"),
      at("needs_info", "2026-12-01T12:00:00Z"),
      at("needs_human", "2026-12-01T08:00:00Z"),
      at("merged", "2026-12-01T11:00:00Z"),
      at("rejected", "2026-12-01T07:00:00Z"),
    ])
    expect(summary).toEqual({
      inFlight: 1,
      queued: 1,
      waiting: 2,
      waitingDecision: 1,
      waitingInfo: 1,
      merged: 1,
      latest: at("needs_info", "2026-12-01T12:00:00Z"),
    })
  })

  it("has nothing to report on an empty line", () => {
    expect(summarizeLine([])).toEqual({
      inFlight: 0,
      queued: 0,
      waiting: 0,
      waitingDecision: 0,
      waitingInfo: 0,
      merged: 0,
      latest: null,
    })
  })
})

describe("pipeline", () => {
  it("places each stage on a node", () => {
    expect(nodeOf("queued")).toBe("intake")
    expect(nodeOf("merging")).toBe("merge")
    expect(nodeOf("merged")).toBe("merge")
    expect(nodeOf("rejected")).toBeNull()
    expect(nodeOf("gate")).toBe("gate")
  })

  it("counts jobs and lights active nodes", () => {
    const state = pipelineState([
      job("build"),
      job("build"),
      job("needs_human"),
      job("merged"),
      job("rejected"),
      job("merging"),
    ])
    expect(state.nodes.build).toEqual({ count: 2, tone: "running" })
    expect(state.nodes.needs_human).toEqual({ count: 1, tone: "human" })
    expect(state.nodes.merge).toEqual({ count: 2, tone: "running" })
    expect(state.nodes.spec).toEqual({ count: 0, tone: "idle" })
  })

  it("shows merged when only finished jobs sit on merge", () => {
    expect(pipelineState([job("merged")]).nodes.merge.tone).toBe("merged")
  })

  it("summarizes reviewer chips with changes first, then running, then pass", () => {
    const state = pipelineState([
      job("review", [
        { check: "gate", verdict: "pass" },
        { check: "code", verdict: "pass" },
        { check: "ux", verdict: "running" },
        { check: "ui", verdict: "pending" },
      ]),
      job("review", [
        { check: "code", verdict: "changes" },
        { check: "ux", verdict: "pass" },
      ]),
      job("build", [{ check: "security", verdict: "running" }]),
    ])
    expect(state.reviewers).toEqual({
      code: "changes",
      ux: "running",
      ui: "idle",
      security: "idle",
    })
  })
})

describe("format", () => {
  it("formats money with three decimals under a dollar", () => {
    expect(formatUsd(0)).toBe("$0.00")
    expect(formatUsd(0.0421)).toBe("$0.042")
    expect(formatUsd(3.5)).toBe("$3.50")
  })

  it("formats durations compactly", () => {
    expect(formatDuration(-5)).toBe("0s")
    expect(formatDuration(42)).toBe("42s")
    expect(formatDuration(600)).toBe("10m")
    expect(formatDuration(3 * 3600 + 5 * 60)).toBe("3h 05m")
    expect(formatDuration(2 * 86400 + 4 * 3600)).toBe("2d 4h")
  })

  it("measures elapsed time against now when unfinished", () => {
    const now = new Date("2026-12-01T00:10:00Z")
    expect(elapsedSeconds("2026-12-01T00:00:00Z", null, now)).toBe(600)
    expect(elapsedSeconds("2026-12-01T00:00:00Z", "2026-12-01T00:01:00Z", now)).toBe(60)
  })

  it("formats percents and SHAs", () => {
    expect(formatPercent(1, 0)).toBe("—")
    expect(formatPercent(1, 3)).toBe("33%")
    expect(shortSha("3f9a1c2e8b7d")).toBe("3f9a1c2")
  })

  it("formats metric values", () => {
    expect(METRIC_FORMATTERS.count(1234.4)).toBe("1,234")
    expect(METRIC_FORMATTERS.percent(66.6)).toBe("67%")
    expect(METRIC_FORMATTERS.usd(0.5)).toBe("$0.50")
    expect(METRIC_FORMATTERS.duration(1500)).toBe("25m")
    expect(METRIC_FORMATTERS.duration(4500)).toBe("1h 15m")
  })
})

describe("formatAgo", () => {
  const now = new Date("2026-12-19T12:00:00Z")
  it("says how long ago, in the largest unit", () => {
    expect(formatAgo("2026-12-19T11:59:30Z", now)).toBe("just now")
    expect(formatAgo("2026-12-19T11:55:00Z", now)).toBe("5m ago")
    expect(formatAgo("2026-12-19T09:00:00Z", now)).toBe("3h ago")
    expect(formatAgo("2026-12-16T12:00:00Z", now)).toBe("3d ago")
  })

  it("never reads a future moment as negative", () => {
    expect(formatAgo("2026-12-19T12:05:00Z", now)).toBe("just now")
  })
})

describe("formatExact", () => {
  it("gives the exact moment in UTC", () => {
    expect(formatExact("2026-12-19T21:06:00Z")).toBe("Dec 19, 2026, 21:06 UTC")
  })
})

describe("times for people", () => {
  const now = new Date("2026-12-23T22:52:00Z")

  it("says how long until a moment", () => {
    expect(formatUntil("2026-12-23T22:52:30Z", now)).toBe("now")
    expect(formatUntil("2026-12-23T23:30:00Z", now)).toBe("in 38 min")
    expect(formatUntil("2026-12-24T21:52:00Z", now)).toBe("in 23 h")
    expect(formatUntil("2026-12-26T22:52:00Z", now)).toBe("in 3 d")
  })

  it("names the visitor's zone instead of assuming UTC", () => {
    const at = "2026-12-24T22:52:00Z"
    expect(formatInZone(at, "UTC")).toBe("Dec 24, 22:52 UTC")
    expect(formatInZone(at, "America/Costa_Rica")).toBe("Dec 24, 16:52 CST")
    expect(formatClockInZone(at, "Asia/Tokyo")).toBe("07:52 GMT+9")
  })
})
