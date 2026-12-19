import { ARTIFACT_KINDS } from "@shipyard/core"
import { describe, expect, it } from "vitest"
import {
  artifactHeadline,
  artifactsFor,
  TAB_KINDS,
  buildStory,
  toArtifactViews,
  toRunRows,
  type ArtifactView,
  type RunSourceRow,
} from "../job-detail"
import type { TimelineEntry } from "../view-models"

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

describe("toArtifactViews", () => {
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

describe("buildStory", () => {
  const artifact = (id: string, round: number, at: string): ArtifactView => ({
    id,
    round,
    kind: "build",
    content: "",
    summary: [],
    headline: null,
    at,
  })
  const event = (id: string, at: string): TimelineEntry => ({
    id,
    at,
    actor: "system",
    title: id,
    tone: "idle",
  })
  const ids = (rounds: ReturnType<typeof buildStory>) =>
    rounds.map((r) => ({
      round: r.round,
      items: r.items.map((i) => (i.kind === "artifact" ? i.artifact.id : i.entry.id)),
    }))

  it("interleaves events and artifacts by time, the artifact first on a tie", () => {
    const story = buildStory(
      [event("queued", "2026-01-01T10:00:00Z"), event("to-spec", "2026-01-01T10:02:00Z")],
      [artifact("intake", 1, "2026-01-01T10:02:00Z")],
    )
    expect(ids(story)).toEqual([{ round: 1, items: ["queued", "intake", "to-spec"] }])
  })

  it("opens a round with its first artifact; the move back stays in the round that failed", () => {
    const story = buildStory(
      [event("gate-to-build", "2026-01-01T10:16:00Z"), event("merged", "2026-01-01T10:40:00Z")],
      [
        artifact("checks-1", 1, "2026-01-01T10:15:00Z"),
        artifact("build-2", 2, "2026-01-01T10:20:00Z"),
      ],
    )
    expect(ids(story)).toEqual([
      { round: 1, items: ["checks-1", "gate-to-build"] },
      { round: 2, items: ["build-2", "merged"] },
    ])
  })

  it("is empty for a job with no history", () => {
    expect(buildStory([], [])).toEqual([])
  })
})

describe("job tabs", () => {
  it("puts every artifact kind in exactly one tab", () => {
    const placed = Object.values(TAB_KINDS).flat()
    expect(placed.toSorted()).toEqual([...ARTIFACT_KINDS].toSorted())
    expect(new Set(placed).size).toBe(placed.length)
  })

  it("keeps a tab to its own kinds, in their order", () => {
    const view = (id: string, kind: ArtifactView["kind"]): ArtifactView => ({
      id,
      round: 1,
      kind,
      content: "",
      summary: [],
      headline: null,
      at: "2026-01-01T10:00:00Z",
    })
    const all = [
      view("i", "intake"),
      view("b", "build"),
      view("c", "review_code"),
      view("s", "spec"),
    ]
    expect(artifactsFor(all, "spec").map((a) => a.id)).toEqual(["i", "s"])
    expect(artifactsFor(all, "diff").map((a) => a.id)).toEqual(["b"])
    expect(artifactsFor(all, "reviews").map((a) => a.id)).toEqual(["c"])
    expect(artifactsFor(all, "gate")).toEqual([])
  })
})
