import { STAGES, type Stage } from "@shipyard/core"
import { describe, expect, it } from "vitest"
import {
  metricHref,
  formatSpend,
  lineCounts,
  lineDots,
  lineMetrics,
  lineNodeOf,
  LINE_NODES,
} from "../overview-line"
import { BOARD_COLUMNS } from "../stages"

const job = (n: number, stage: Stage, updatedAt = `2026-12-17T0${String(n)}:00:00Z`) => ({
  id: `id-${String(n)}`,
  slug: `00${String(n)}-job`,
  issueNumber: n,
  issueTitle: `Job ${String(n)}`,
  stage,
  updatedAt,
})

describe("the pipeline line", () => {
  it("puts only jobs in flight on its seven nodes", () => {
    expect(LINE_NODES.map((n) => n.label)).toEqual([
      "Intake",
      "Spec",
      "Build",
      "Gate",
      "Review",
      "Approve",
      "Merge",
    ])
    expect(lineNodeOf("queued")).toBe("intake")
    expect(lineNodeOf("merging")).toBe("merge")
    for (const stage of ["needs_info", "needs_human", "merged", "rejected"] as const)
      expect(lineNodeOf(stage)).toBeNull()
  })

  it("draws a queued job as a ring and keeps dots oldest first", () => {
    const dots = lineDots([job(2, "build"), job(1, "queued"), job(3, "needs_human")])
    expect(dots.map((d) => [d.issueNumber, d.node, d.queued])).toEqual([
      [1, "intake", true],
      [2, "build", false],
    ])
    expect(lineCounts(dots)).toMatchObject({ intake: 1, build: 1, merge: 0 })
  })

  it("is empty, not invented, when nothing is in flight", () => {
    expect(lineDots([job(1, "merged"), job(2, "needs_human")])).toEqual([])
    expect(Object.values(lineCounts([])).every((n) => n === 0)).toBe(true)
  })
})

describe("the metrics strip", () => {
  it("formats spend against the lifetime cap", () => {
    expect(formatSpend(0, 5)).toBe("$0.00 of $5")
    expect(formatSpend(1.234, 5)).toBe("$1.23 of $5")
    expect(formatSpend(0.5, 7.5)).toBe("$0.500 of $7.50")
    expect(formatSpend(2, null)).toBe("$2.00 · no cap")
  })

  it("agrees with the board's columns for every stage", () => {
    const jobs = STAGES.map((stage, i) => job(i + 1, stage))
    const inColumn = (id: string) =>
      jobs.filter((j) =>
        (BOARD_COLUMNS.find((c) => c.id === id)?.stages as readonly Stage[]).includes(j.stage),
      )
    const [inFlight, waiting, merged, spend] = lineMetrics(jobs, { spentUsd: 0, capUsd: 5 })
    const active = ["intake", "spec", "build", "gate", "review", "approve"]
      .flatMap(inColumn)
      .filter((j) => j.stage !== "queued" && j.stage !== "needs_info")
    expect(inFlight?.value).toBe(String(active.length))
    expect(inFlight?.detail).toBe("1 queued")
    const needsInfo = inColumn("intake").filter((j) => j.stage === "needs_info").length
    expect(waiting?.value).toBe(String(inColumn("needs_human").length + needsInfo))
    expect(merged?.value).toBe(String(inColumn("done").filter((j) => j.stage === "merged").length))
    expect(spend?.value).toBe("$0.00 of $5")
  })
})

describe("metricHref", () => {
  it("leads each count to the list it counts", () => {
    expect(metricHref("in_flight", undefined)).toBe("/board?outcome=active")
    expect(metricHref("merged", undefined)).toBe("/board?outcome=merged")
    expect(metricHref("waiting", undefined)).toBe("/waiting")
    expect(metricHref("spend", undefined)).toBeNull()
  })

  it("carries the samples choice so the list shows the same jobs", () => {
    expect(metricHref("in_flight", true)).toBe("/board?outcome=active&samples=1")
    expect(metricHref("waiting", false)).toBe("/waiting?samples=0")
  })
})
