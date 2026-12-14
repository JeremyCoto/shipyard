import { describe, expect, it } from "vitest"
import {
  roundChips,
  toIso,
  toJobCardView,
  toJobCardViews,
  toNumber,
  toSurfaces,
  toTimelineEntry,
  type JobCardSource,
  type RunSource,
} from "../job-mapping"

const ROW: JobCardSource = {
  id: "j1",
  slug: "902-weekly-stats",
  issueNumber: 902,
  issueTitle: "Weekly stats",
  issueUrl: "https://github.com/o/r/issues/902",
  issueAuthor: "octocat",
  stage: "review",
  risk: "medium",
  surfaces: ["ui", "nonsense"],
  round: 1,
  maxRounds: 3,
  prUrl: null,
  previewUrl: null,
  routedReviewers: { code: "claude-haiku-5-5", ux: "claude-sonnet-5-5", ui: "claude-haiku-5-5" },
  costUsd: "0.640400",
  isSample: true,
  queuedAt: "2026-12-02 10:00:00+00",
  finishedAt: null,
  updatedAt: "2026-12-02 10:19:00.123+00",
}

const run = (
  role: string,
  round: number,
  status: string,
  verdict: string | null = null,
): RunSource => ({
  jobId: "j1",
  round,
  role,
  status,
  verdict,
})

describe("toIso", () => {
  it("accepts Postgres text and ISO timestamps", () => {
    expect(toIso("2026-12-02 10:00:00+00")).toBe("2026-12-02T10:00:00.000Z")
    expect(toIso("2026-12-02 05:00:00-05")).toBe("2026-12-02T10:00:00.000Z")
    expect(toIso("2026-12-02 10:00:00.5+00:00")).toBe("2026-12-02T10:00:00.500Z")
    expect(toIso("2026-12-02T10:00:00Z")).toBe("2026-12-02T10:00:00.000Z")
  })

  it("rejects garbage", () => {
    expect(() => toIso("yesterday")).toThrow(/invalid timestamp/)
  })
})

describe("toSurfaces", () => {
  it("accepts arrays and Postgres array literals, dropping unknown values", () => {
    expect(toSurfaces(["ui", "x"])).toEqual(["ui"])
    expect(toSurfaces("{ui,security}")).toEqual(["ui", "security"])
    expect(toSurfaces("{}")).toEqual([])
    expect(toSurfaces(null)).toEqual([])
  })
})

describe("toNumber", () => {
  it("parses numerics and falls back to zero", () => {
    expect(toNumber("1.5")).toBe(1.5)
    expect(toNumber(2)).toBe(2)
    expect(toNumber(null)).toBe(0)
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber("abc")).toBe(0)
  })
})

describe("roundChips", () => {
  const job = { round: 1, stage: "review", routedReviewers: ROW.routedReviewers }

  it("is empty before the first gate run", () => {
    expect(roundChips(job, [run("builder", 1, "succeeded", "READY")])).toEqual([])
  })

  it("shows the gate and every routed reviewer once review starts", () => {
    expect(
      roundChips(job, [
        run("gate", 1, "succeeded", "PASS"),
        run("reviewer_code", 1, "succeeded", "PASS"),
        run("reviewer_ux", 1, "running"),
      ]),
    ).toEqual([
      { check: "gate", verdict: "pass" },
      { check: "code", verdict: "pass" },
      { check: "ux", verdict: "running" },
      { check: "ui", verdict: "pending" },
    ])
  })

  it("shows reviewers as pending the moment the job enters review", () => {
    expect(roundChips(job, [run("gate", 1, "succeeded", "PASS")]).map((c) => c.verdict)).toEqual([
      "pass",
      "pending",
      "pending",
      "pending",
    ])
  })

  it("uses the latest gated round and only the gate while rebuilding", () => {
    const rebuilding = { round: 2, stage: "build", routedReviewers: { code: "m" } }
    expect(
      roundChips(rebuilding, [run("gate", 1, "succeeded", "FAIL"), run("builder", 2, "running")]),
    ).toEqual([{ check: "gate", verdict: "fail" }])
  })

  it("maps changes, failures, queued runs and verdict-less runs", () => {
    const chips = roundChips(
      {
        round: 1,
        stage: "review",
        routedReviewers: { code: "m", security: "m", ux: "m", ui: "m" },
      },
      [
        run("gate", 1, "queued"),
        run("reviewer_code", 1, "succeeded", "CHANGES"),
        run("reviewer_security", 1, "failed"),
        run("reviewer_ux", 1, "succeeded"),
      ],
    )
    expect(chips.map((c) => c.verdict)).toEqual(["running", "changes", "fail", "pass", "pending"])
  })

  it("ignores malformed routing", () => {
    expect(
      roundChips({ round: 1, stage: "review", routedReviewers: null }, [
        run("gate", 1, "succeeded", "PASS"),
      ]),
    ).toEqual([{ check: "gate", verdict: "pass" }])
  })
})

describe("toJobCardView", () => {
  it("maps a public_job_cards row", () => {
    const view = toJobCardView(ROW, [
      run("gate", 1, "succeeded", "PASS"),
      { ...run("gate", 1, "succeeded", "FAIL"), jobId: "other" },
    ])
    expect(view).toMatchObject({
      id: "j1",
      stage: "review",
      risk: "medium",
      surfaces: ["ui"],
      costUsd: 0.6404,
      queuedAt: "2026-12-02T10:00:00.000Z",
      updatedAt: "2026-12-02T10:19:00.123Z",
      finishedAt: null,
    })
    expect(view?.chips[0]).toEqual({ check: "gate", verdict: "pass" })
  })

  it("applies defaults for nullable columns", () => {
    const view = toJobCardView(
      {
        ...ROW,
        risk: null,
        surfaces: null,
        round: null,
        maxRounds: null,
        issueTitle: null,
        issueUrl: null,
        issueAuthor: null,
        isSample: null,
        finishedAt: "2026-12-02 11:00:00+00",
      },
      [],
    )
    expect(view).toMatchObject({
      risk: null,
      surfaces: [],
      round: 1,
      maxRounds: 3,
      issueTitle: "",
      isSample: false,
      finishedAt: "2026-12-02T11:00:00.000Z",
    })
  })

  it("drops rows that are not valid jobs", () => {
    expect(toJobCardView({ ...ROW, stage: "limbo" }, [])).toBeNull()
    expect(toJobCardViews([ROW, { ...ROW, id: null }], [])).toHaveLength(1)
  })
})

describe("toTimelineEntry", () => {
  const base = { id: 7n, actor: "system", createdAt: "2026-12-02 10:00:00+00" }

  it("describes transitions with their reason", () => {
    expect(
      toTimelineEntry({
        ...base,
        type: "transition",
        fromStage: "gate",
        toStage: "build",
        payload: { reason: "gate_failed" },
      }),
    ).toEqual({
      id: "7",
      at: "2026-12-02T10:00:00.000Z",
      actor: "system",
      title: "Gate → Build",
      tone: "running",
      detail: "The gate failed, so the builder gets another round.",
    })
    expect(
      toTimelineEntry({
        ...base,
        type: "transition",
        fromStage: null,
        toStage: "intake",
        payload: { reason: "custom" },
      }),
    ).toMatchObject({
      title: "Intake",
      detail: "custom",
    })
    expect(
      toTimelineEntry({
        ...base,
        type: "transition",
        fromStage: "approve",
        toStage: "needs_human",
        payload: null,
      }),
    ).not.toHaveProperty("detail")
  })

  it("describes side events", () => {
    expect(
      toTimelineEntry({ ...base, type: "pr_merged", fromStage: null, toStage: null, payload: {} }),
    ).toMatchObject({ title: "Pull request merged", tone: "merged" })
    expect(
      toTimelineEntry({
        ...base,
        type: "label_added",
        fromStage: null,
        toStage: null,
        payload: { label: "factory:needs-human" },
      }),
    ).toMatchObject({ title: "Label added", detail: "factory:needs-human", tone: "idle" })
    expect(
      toTimelineEntry({
        ...base,
        type: "workflow_retried",
        fromStage: null,
        toStage: null,
        payload: { label: 3 },
      }),
    ).toEqual({
      id: "7",
      at: "2026-12-02T10:00:00.000Z",
      actor: "system",
      title: "workflow retried",
      tone: "idle",
    })
  })
})
