import { describe, expect, it } from "vitest"
import {
  applyBoardFilters,
  groupByColumn,
  hasActiveFilters,
  parseBoardFilters,
  serializeBoardFilters,
  type BoardFilters,
} from "../board-filters"
import type { JobCardView } from "../view-models"

const job = (over: Partial<JobCardView>): JobCardView => ({
  id: "x",
  slug: "x",
  issueNumber: 1,
  issueTitle: "Dark mode toggle",
  issueUrl: "",
  issueAuthor: "octocat",
  stage: "build",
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
  chips: [],
  ...over,
})

const NONE: BoardFilters = {
  risk: null,
  surface: null,
  outcome: null,
  column: null,
  query: "",
  samples: undefined,
}

describe("parseBoardFilters", () => {
  it("reads valid values and ignores the rest", () => {
    expect(
      parseBoardFilters({
        risk: "high",
        surface: ["ui", "security"],
        outcome: "merged",
        column: "gate",
        q: "  dark ",
        samples: "1",
      }),
    ).toEqual({
      risk: "high",
      surface: "ui",
      outcome: "merged",
      column: "gate",
      query: "dark",
      samples: true,
    })
    expect(
      parseBoardFilters({
        risk: "extreme",
        surface: "db",
        outcome: "won",
        column: "nope",
        samples: "maybe",
      }),
    ).toEqual(NONE)
    expect(parseBoardFilters({ samples: "0" }).samples).toBe(false)
    expect(parseBoardFilters({ q: "a".repeat(500) }).query).toHaveLength(100)
  })

  it("round-trips through the query string", () => {
    const filters: BoardFilters = {
      risk: "low",
      surface: "security",
      outcome: "active",
      column: "review",
      query: "csv",
      samples: false,
    }
    expect(
      parseBoardFilters(Object.fromEntries(new URLSearchParams(serializeBoardFilters(filters)))),
    ).toEqual(filters)
    expect(serializeBoardFilters(NONE)).toBe("")
    expect(serializeBoardFilters({ ...NONE, samples: true })).toBe("samples=1")
  })
})

describe("applyBoardFilters", () => {
  const jobs = [
    job({ id: "a", risk: "high", surfaces: ["security"], stage: "needs_human" }),
    job({ id: "b", surfaces: ["ui"], stage: "merged", issueNumber: 42 }),
    job({ id: "c", stage: "rejected", issueTitle: "Export CSV", issueAuthor: "Hubot" }),
    job({ id: "d", stage: "needs_info" }),
    job({ id: "e", stage: "review" }),
  ]
  const ids = (f: Partial<BoardFilters>) =>
    applyBoardFilters(jobs, { ...NONE, ...f }).map((j) => j.id)

  it("filters by each dimension", () => {
    expect(ids({})).toEqual(["a", "b", "c", "d", "e"])
    expect(ids({ risk: "high" })).toEqual(["a"])
    expect(ids({ surface: "ui" })).toEqual(["b"])
    expect(ids({ outcome: "needs_human" })).toEqual(["a", "d"])
    expect(ids({ outcome: "merged" })).toEqual(["b"])
    expect(ids({ outcome: "rejected" })).toEqual(["c"])
    expect(ids({ outcome: "active" })).toEqual(["e"])
    expect(ids({ column: "review" })).toEqual(["e"])
  })

  it("searches title, issue number and author, case-insensitively", () => {
    expect(ids({ query: "csv" })).toEqual(["c"])
    expect(ids({ query: "#42" })).toEqual(["b"])
    expect(ids({ query: "hubot" })).toEqual(["c"])
  })
})

describe("helpers", () => {
  it("detects active filters, ignoring the samples toggle", () => {
    expect(hasActiveFilters(NONE)).toBe(false)
    expect(hasActiveFilters({ ...NONE, samples: true })).toBe(false)
    expect(hasActiveFilters({ ...NONE, query: "x" })).toBe(true)
    expect(hasActiveFilters({ ...NONE, column: "gate" })).toBe(true)
  })

  it("groups jobs into every board column", () => {
    const groups = groupByColumn([
      job({ stage: "queued" }),
      job({ stage: "merging" }),
      job({ stage: "merged" }),
    ])
    expect(groups.intake).toHaveLength(1)
    expect(groups.approve).toHaveLength(1)
    expect(groups.done).toHaveLength(1)
    expect(Object.keys(groups)).toHaveLength(8)
  })
})

describe("pipeline and board mapping", () => {
  it("maps nodes to columns and back", async () => {
    const { nodeToColumn, columnToNode } = await import("../board-filters")
    expect(nodeToColumn("merge")).toBe("done")
    expect(nodeToColumn("gate")).toBe("gate")
    expect(columnToNode("done")).toBe("merge")
    expect(columnToNode("review")).toBe("review")
    expect(columnToNode(null)).toBeNull()
  })
})
