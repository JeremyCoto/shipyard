import { describe, expect, it } from "vitest"
import type { EventSource } from "../job-mapping"
import {
  buildFrames,
  cardAt,
  featuredReplay,
  stepDelayMs,
  visibleCount,
  type ReplayFrame,
  type ReplayRun,
  parseStep,
} from "../replay"
import type { JobCardView } from "../view-models"

const ev = (
  id: number,
  from: string | null,
  to: string | null,
  at: string,
  type = "transition",
): EventSource => ({
  id,
  type,
  fromStage: from,
  toStage: to,
  actor: "system",
  payload: {},
  createdAt: at,
})

const EVENTS = [
  ev(1, "queued", "intake", "2026-12-02 10:00:30+00"),
  ev(2, "intake", "spec", "2026-12-02 10:02:00+00"),
  ev(3, "spec", "build", "2026-12-02 10:04:00+00"),
  ev(4, null, null, "2026-12-02 10:06:00+00", "pr_opened"),
  ev(5, "build", "gate", "2026-12-02 10:07:00+00"),
  ev(6, "gate", "build", "2026-12-02 10:09:00+00"),
  ev(7, "build", "gate", "2026-12-02 10:12:00+00"),
  ev(8, "gate", "review", "2026-12-02 10:14:00+00"),
  ev(9, "review", "approve", "2026-12-02 10:16:00+00"),
  ev(10, "approve", "merging", "2026-12-02 10:17:00+00"),
  ev(11, "merging", "merged", "2026-12-02 10:18:00+00"),
]

function frameAt(frames: readonly ReplayFrame[], i: number): ReplayFrame {
  const frame = frames[i]
  if (!frame) throw new Error(`no frame ${String(i)}`)
  return frame
}

describe("buildFrames", () => {
  const frames = buildFrames("2026-12-02 10:00:00+00", EVENTS)

  it("starts queued and follows every event", () => {
    expect(frames).toHaveLength(EVENTS.length + 1)
    expect(frames[0]).toMatchObject({ stage: "queued", round: 1, at: "2026-12-02T10:00:00.000Z" })
    expect(frames.map((f) => f.stage)).toEqual([
      "queued",
      "intake",
      "spec",
      "build",
      "build",
      "gate",
      "build",
      "gate",
      "review",
      "approve",
      "merging",
      "merged",
    ])
  })

  it("counts a new round only when the job goes back to build", () => {
    expect(frames.map((f) => f.round)).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2])
  })
})

describe("stepDelayMs", () => {
  it("compresses time, clamps it and divides by speed", () => {
    expect(stepDelayMs("2026-12-02T10:00:00Z", "2026-12-02T10:00:01Z", 1)).toBe(600)
    expect(stepDelayMs("2026-12-02T10:00:00Z", "2026-12-02T10:01:00Z", 1)).toBe(2000)
    expect(stepDelayMs("2026-12-02T10:00:00Z", "2026-12-02T11:00:00Z", 1)).toBe(2400)
    expect(stepDelayMs("2026-12-02T10:00:00Z", "2026-12-02T11:00:00Z", 4)).toBe(600)
    expect(stepDelayMs("2026-12-02T10:00:00Z", "2026-12-02T11:00:00Z", 2)).toBe(1200)
    expect(stepDelayMs("2026-12-02T10:01:00Z", "2026-12-02T10:00:00Z", 4)).toBe(150)
  })
})

describe("parseStep", () => {
  it("opens a shared link on its step, counted from 1", () => {
    expect(parseStep("3", 13)).toBe(2)
    expect(parseStep(["5", "9"], 13)).toBe(4)
  })

  it("keeps a bad or missing step inside the recording", () => {
    expect(parseStep(undefined, 13)).toBe(0)
    expect(parseStep("0", 13)).toBe(0)
    expect(parseStep("99", 13)).toBe(12)
    expect(parseStep("2.5", 13)).toBe(0)
    expect(parseStep("abc", 13)).toBe(0)
    expect(parseStep("3", 0)).toBe(0)
  })
})

describe("cardAt", () => {
  const base: JobCardView = {
    id: "j",
    slug: "j",
    issueNumber: 1,
    issueTitle: "t",
    issueUrl: "",
    issueAuthor: "a",
    stage: "merged",
    risk: "low",
    surfaces: [],
    round: 2,
    maxRounds: 3,
    prUrl: null,
    previewUrl: null,
    costUsd: 9,
    isSample: true,
    queuedAt: "2026-12-02T10:00:00.000Z",
    finishedAt: "2026-12-02T10:18:00.000Z",
    updatedAt: "2026-12-02T10:18:00.000Z",
    chips: [],
  }
  const runs: ReplayRun[] = [
    {
      round: 1,
      role: "gate",
      status: "succeeded",
      verdict: "FAIL",
      costUsd: "0",
      startedAt: "2026-12-02 10:07:00+00",
      finishedAt: "2026-12-02 10:09:00+00",
    },
    {
      round: 2,
      role: "gate",
      status: "succeeded",
      verdict: "PASS",
      costUsd: "0",
      startedAt: "2026-12-02 10:12:00+00",
      finishedAt: "2026-12-02 10:14:00+00",
    },
    {
      round: 2,
      role: "reviewer_code",
      status: "succeeded",
      verdict: "PASS",
      costUsd: "0.10",
      startedAt: "2026-12-02 10:14:00+00",
      finishedAt: "2026-12-02 10:15:00+00",
    },
    {
      round: 1,
      role: "builder",
      status: "succeeded",
      verdict: "READY",
      costUsd: "0.50",
      startedAt: null,
      finishedAt: null,
    },
  ]
  const frames = buildFrames("2026-12-02 10:00:00+00", EVENTS)

  it("shows a running gate, then its verdict, then reviewers", () => {
    expect(cardAt(base, frameAt(frames, 5), runs, { code: "m" }).chips).toEqual([
      { check: "gate", verdict: "running" },
    ])
    expect(cardAt(base, frameAt(frames, 6), runs, { code: "m" })).toMatchObject({
      stage: "build",
      round: 2,
      chips: [{ check: "gate", verdict: "fail" }],
      finishedAt: null,
    })
    const review = cardAt(base, frameAt(frames, 8), runs, { code: "m" })
    expect(review.chips).toEqual([
      { check: "gate", verdict: "pass" },
      { check: "code", verdict: "running" },
    ])
    const done = cardAt(base, frameAt(frames, 11), runs, { code: "m" })
    expect(done).toMatchObject({
      stage: "merged",
      costUsd: 0.1,
      finishedAt: "2026-12-02T10:18:00.000Z",
    })
  })

  it("has no chips or cost before the gate", () => {
    expect(cardAt(base, frameAt(frames, 0), runs, { code: "m" })).toMatchObject({
      chips: [],
      costUsd: 0,
      stage: "queued",
    })
  })
})

describe("visibleCount", () => {
  it("counts artifacts written by the frame's time", () => {
    const frames = buildFrames("2026-12-02 10:00:00+00", EVENTS)
    const times = ["2026-12-02T10:01:00Z", "2026-12-02T10:03:00Z", "2026-12-02T10:30:00Z"]
    expect(visibleCount(times, frameAt(frames, 0))).toBe(0)
    expect(visibleCount(times, frameAt(frames, 2))).toBe(1)
    expect(visibleCount(times, frameAt(frames, 11))).toBe(2)
  })
})

describe("featuredReplay", () => {
  const job = (id: string, stage: JobCardView["stage"], round = 1): JobCardView => ({
    id,
    slug: id,
    issueNumber: 1,
    issueTitle: "",
    issueUrl: "",
    issueAuthor: "",
    stage,
    risk: null,
    surfaces: [],
    round,
    maxRounds: 3,
    prUrl: null,
    previewUrl: null,
    costUsd: 0,
    isSample: true,
    queuedAt: "2026-12-01T00:00:00Z",
    finishedAt: null,
    updatedAt: "2026-12-01T00:00:00Z",
    chips: [],
  })

  it("prefers a merged job with several rounds, then any merged job, then anything", () => {
    expect(featuredReplay([job("a", "merged"), job("b", "merged", 2)])?.id).toBe("b")
    expect(featuredReplay([job("a", "build"), job("b", "merged")])?.id).toBe("b")
    expect(featuredReplay([job("a", "build")])?.id).toBe("a")
    expect(featuredReplay([])).toBeUndefined()
  })
})
