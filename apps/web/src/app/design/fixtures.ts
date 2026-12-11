import type { Stage } from "@shipyard/core"
import type { JobCardView, RoundChip, TimelineEntry } from "@/lib/view-models"

/** Catalog-only fixtures. Every card is flagged as sample data. */
export const DESIGN_NOW = new Date("2026-12-01T16:00:00Z")

let n = 900
function card(stage: Stage, title: string, extra: Partial<JobCardView> = {}): JobCardView {
  n += 1
  return {
    id: `design-${String(n)}`,
    slug: `${String(n)}-design`,
    issueNumber: n,
    issueTitle: title,
    issueUrl: "https://github.com/JeremyCoto/shipyard-playground/issues",
    issueAuthor: "sample-author",
    stage,
    risk: "low",
    surfaces: [],
    round: 1,
    maxRounds: 3,
    prUrl: null,
    previewUrl: null,
    costUsd: 0.21,
    isSample: true,
    queuedAt: "2026-12-01T15:20:00Z",
    finishedAt: null,
    updatedAt: "2026-12-01T15:58:00Z",
    chips: [],
    ...extra,
  }
}

const gate = (verdict: RoundChip["verdict"]): RoundChip => ({ check: "gate", verdict })

export const DESIGN_JOBS: readonly JobCardView[] = [
  card("intake", "Add keyboard shortcuts for the timer", { costUsd: 0.03 }),
  card("needs_info", "Better stats", { risk: "medium", surfaces: ["ui"], costUsd: 0.02 }),
  card("build", "Persist completed pomodoros per day", {
    risk: "medium",
    round: 2,
    chips: [gate("fail")],
    costUsd: 1.42,
  }),
  card("review", "Show weekly focus stats on the stats page with a bar per day", {
    risk: "medium",
    surfaces: ["ui"],
    prUrl: "https://github.com/JeremyCoto/shipyard-playground/pulls",
    previewUrl: "https://vercel.com",
    chips: [
      gate("pass"),
      { check: "code", verdict: "pass" },
      { check: "ux", verdict: "running" },
      { check: "ui", verdict: "pending" },
    ],
    costUsd: 2.05,
  }),
  card("needs_human", "Sign in with GitHub to sync tasks across devices and keep history", {
    risk: "high",
    surfaces: ["ui", "security"],
    prUrl: "https://github.com/JeremyCoto/shipyard-playground/pulls",
    chips: [
      gate("pass"),
      { check: "code", verdict: "pass" },
      { check: "security", verdict: "pass" },
      { check: "ux", verdict: "changes" },
    ],
    costUsd: 3.87,
  }),
  card("merged", "Add a dark/light theme toggle", {
    surfaces: ["ui"],
    finishedAt: "2026-12-01T15:51:00Z",
    prUrl: "https://github.com/JeremyCoto/shipyard-playground/pulls",
    chips: [
      gate("pass"),
      { check: "code", verdict: "pass" },
      { check: "ux", verdict: "pass" },
      { check: "ui", verdict: "pass" },
    ],
    costUsd: 1.12,
  }),
  card("rejected", "Send all my tasks to my server", {
    risk: "high",
    surfaces: ["security"],
    finishedAt: "2026-12-01T15:23:00Z",
    costUsd: 0.04,
  }),
]

export const DESIGN_TIMELINE: readonly TimelineEntry[] = [
  { id: "1", at: "2026-12-01T15:20:00Z", actor: "github", title: "Labeled factory", tone: "idle" },
  {
    id: "2",
    at: "2026-12-01T15:22:10Z",
    actor: "agent:intake",
    title: "Intake accepted",
    detail: "Risk low · surfaces ui",
    tone: "pass",
  },
  {
    id: "3",
    at: "2026-12-01T15:31:40Z",
    actor: "agent:builder",
    title: "Build ready",
    detail: "Draft PR opened",
    tone: "running",
  },
  {
    id: "4",
    at: "2026-12-01T15:33:05Z",
    actor: "system",
    title: "Gate failed",
    detail: "1 test failed — back to the builder",
    tone: "human",
  },
  {
    id: "5",
    at: "2026-12-01T15:40:15Z",
    actor: "agent:reviewer_ux",
    title: "UX asked for changes",
    tone: "changes",
  },
  { id: "6", at: "2026-12-01T15:51:00Z", actor: "system", title: "Merged", tone: "merged" },
]
