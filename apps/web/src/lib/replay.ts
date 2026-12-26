import { isStage, type Stage } from "@shipyard/core"
import { roundChips, toIso, toNumber, toTimelineEntry, type EventSource } from "./job-mapping"
import type { JobCardView, RoundChip, TimelineEntry } from "./view-models"

// A replay rebuilds a finished job one recorded event at a time. Everything here is pure, so
// the player only keeps an index and a timer.

export interface ReplayFrame {
  at: string
  stage: Stage
  round: number
  entry: TimelineEntry
}

export interface ReplayRun {
  round: number
  role: string
  status: string
  verdict: string | null
  costUsd: string
  startedAt: string | null
  finishedAt: string | null
}

/**
 * Only the fields the player reads. The page hands runs to a client component, so anything else
 * on the row (errors, token counts, Actions ids) would ship in the HTML for nothing.
 */
export function toReplayRuns(rows: readonly ReplayRun[]): ReplayRun[] {
  return rows.map(({ round, role, status, verdict, costUsd, startedAt, finishedAt }) => ({
    round,
    role,
    status,
    verdict,
    costUsd,
    startedAt,
    finishedAt,
  }))
}

const REBUILD_FROM = new Set<Stage>(["gate", "review", "needs_human"])

/** One frame per event; the first frame is the job waiting in the queue. */
export function buildFrames(queuedAt: string, events: readonly EventSource[]): ReplayFrame[] {
  const start = toIso(queuedAt)
  let previous: ReplayFrame = {
    at: start,
    stage: "queued",
    round: 1,
    entry: {
      id: "queued",
      at: start,
      actor: "github",
      title: "Issue labeled factory",
      tone: "idle",
    },
  }
  const frames: ReplayFrame[] = [previous]
  for (const event of events) {
    const moved = event.type === "transition" && isStage(event.toStage)
    const stage = moved && isStage(event.toStage) ? event.toStage : previous.stage
    const rebuilt =
      moved && stage === "build" && isStage(event.fromStage) && REBUILD_FROM.has(event.fromStage)
    previous = {
      at: toIso(event.createdAt),
      stage,
      round: previous.round + (rebuilt ? 1 : 0),
      entry: toTimelineEntry(event),
    }
    frames.push(previous)
  }
  return frames
}

export const SPEEDS = [1, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]

const MIN_STEP_MS = 600
const MAX_STEP_MS = 2400
/** Real minutes become fractions of a second; long waits are capped so nothing drags. */
const TIME_COMPRESSION = 30

export function stepDelayMs(fromIso: string, toIsoValue: string, speed: Speed): number {
  const gap = Math.max(0, Date.parse(toIsoValue) - Date.parse(fromIso))
  const base = Math.min(MAX_STEP_MS, Math.max(MIN_STEP_MS, gap / TIME_COMPRESSION))
  return Math.round(base / speed)
}

/** What a run looked like at `at`: not started, still running, or finished with its verdict. */
function runAt(run: ReplayRun, at: number): { status: string; verdict: string | null } | null {
  if (!run.startedAt || Date.parse(toIso(run.startedAt)) > at) return null
  const done = run.finishedAt !== null && Date.parse(toIso(run.finishedAt)) <= at
  return done ? { status: run.status, verdict: run.verdict } : { status: "running", verdict: null }
}

/** The card as it looked at a frame: stage, round, chips and the cost spent so far. */
export function cardAt(
  base: JobCardView,
  frame: ReplayFrame,
  runs: readonly ReplayRun[],
  routedReviewers: unknown,
): JobCardView {
  const at = Date.parse(frame.at)
  const visible = runs.flatMap((run) => {
    const state = runAt(run, at)
    return state ? [{ jobId: base.id, round: run.round, role: run.role, ...state }] : []
  })
  const spent = runs
    .filter((r) => r.finishedAt !== null && Date.parse(toIso(r.finishedAt)) <= at)
    .reduce((sum, r) => sum + toNumber(r.costUsd), 0)
  const chips: RoundChip[] = roundChips(
    { round: frame.round, stage: frame.stage, routedReviewers },
    visible,
  )
  const terminal = frame.stage === "merged" || frame.stage === "rejected"
  return {
    ...base,
    stage: frame.stage,
    round: frame.round,
    chips,
    costUsd: spent,
    finishedAt: terminal ? frame.at : null,
    updatedAt: frame.at,
  }
}

/** Artifacts written up to the frame's time. */
export function visibleCount(artifactTimes: readonly string[], frame: ReplayFrame): number {
  const at = Date.parse(frame.at)
  return artifactTimes.filter((t) => Date.parse(t) <= at).length
}

/**
 * The replay worth showing first: a merged job that needed more than one round shows the
 * whole loop, then any merged job, then whatever exists.
 */
export function featuredReplay(jobs: readonly JobCardView[]): JobCardView | undefined {
  return (
    jobs.find((j) => j.stage === "merged" && j.round > 1) ??
    jobs.find((j) => j.stage === "merged") ??
    jobs[0]
  )
}

/** The step a shared replay link opens on (?step=, counted from 1), kept inside the recording. */
export function parseStep(value: string | string[] | undefined, frames: number): number {
  const raw = Array.isArray(value) ? value[0] : value
  const step = Number(raw)
  if (!raw || !Number.isInteger(step) || frames < 1) return 0
  return Math.min(Math.max(step, 1), frames) - 1
}
