import {
  isRiskLevel,
  isStage,
  REVIEWER_KINDS,
  SURFACES,
  type ReviewerKind,
  type Surface,
} from "@shipyard/core"
import { STAGE_LABEL, stageTone } from "./stages"
import type { ChipVerdict, JobCardView, RoundChip, StageTone, TimelineEntry } from "./view-models"
import type { WaitingAsk } from "./waiting"

// Turns database rows into the view models the components render. Pure and shared by every
// page, so the board, the job page and the replay always agree on what a job looks like.

/** The card columns read from `public_job_cards` (all nullable, as views are). */
export interface JobCardSource {
  id: string | null
  slug: string | null
  issueNumber: number | null
  issueTitle: string | null
  issueUrl: string | null
  issueAuthor: string | null
  stage: string | null
  risk: string | null
  /** text[]; drizzle-kit types the view column loosely, so accept what the driver returns. */
  surfaces: unknown
  round: number | null
  maxRounds: number | null
  prUrl: string | null
  prNumber?: number | null
  previewUrl: string | null
  routedReviewers: unknown
  costUsd: string | null
  isSample: boolean | null
  queuedAt: string | null
  finishedAt: string | null
  updatedAt: string | null
}

export interface RunSource {
  jobId: string
  round: number
  role: string
  status: string
  verdict: string | null
}

export interface EventSource {
  id: string | number | bigint
  type: string
  fromStage: string | null
  toStage: string | null
  actor: string
  payload: unknown
  createdAt: string
}

/** Postgres text timestamps ("2026-12-02 10:00:00+00") to ISO 8601. ISO input passes through. */
export function toIso(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2} /.test(value) ? normalizePgTimestamp(value) : value)
  if (Number.isNaN(date.getTime())) throw new Error(`invalid timestamp: ${value}`)
  return date.toISOString()
}

function normalizePgTimestamp(value: string): string {
  const withT = value.replace(" ", "T")
  // "+00" or "-05" offsets need minutes to be valid ISO.
  return /[+-]\d{2}$/.test(withT) ? `${withT}:00` : withT
}

export function toNumber(value: string | number | null | undefined): number {
  const n = typeof value === "number" ? value : Number(value ?? 0)
  return Number.isFinite(n) ? n : 0
}

/** Surfaces from a text[] value or its Postgres literal ("{ui,security}"). */
export function toSurfaces(value: unknown): Surface[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.replace(/^\{|\}$/g, "").split(",")
      : []
  return items.filter((s): s is Surface => (SURFACES as readonly unknown[]).includes(s))
}

function routedKinds(routed: unknown): ReviewerKind[] {
  if (typeof routed !== "object" || routed === null) return []
  return REVIEWER_KINDS.filter((kind) => kind in routed)
}

function runVerdict(run: RunSource | undefined): ChipVerdict {
  if (!run) return "pending"
  if (run.status === "queued" || run.status === "running") return "running"
  switch (run.verdict) {
    case "PASS":
      return "pass"
    case "CHANGES":
      return "changes"
    case "FAIL":
      return "fail"
    default:
      return run.status === "succeeded" ? "pass" : "fail"
  }
}

const AFTER_GATE = new Set(["review", "approve", "merging", "merged", "needs_human"])

/**
 * Chips for the latest round that reached the gate: the gate itself, then one per routed
 * reviewer once review has started in that round.
 */
export function roundChips(
  job: { round: number; stage: string; routedReviewers: unknown },
  runs: readonly RunSource[],
): RoundChip[] {
  const gateRuns = runs.filter((r) => r.role === "gate")
  if (gateRuns.length === 0) return []
  const round = Math.max(...gateRuns.map((r) => r.round))
  const inRound = runs.filter((r) => r.round === round)
  const latest = (role: string) => inRound.filter((r) => r.role === role).at(-1)
  const chips: RoundChip[] = [{ check: "gate", verdict: runVerdict(latest("gate")) }]
  const reviewing =
    inRound.some((r) => r.role.startsWith("reviewer_")) ||
    (job.round === round && AFTER_GATE.has(job.stage))
  if (!reviewing) return chips
  for (const kind of routedKinds(job.routedReviewers)) {
    chips.push({ check: kind, verdict: runVerdict(latest(`reviewer_${kind}`)) })
  }
  return chips
}

/** A card view, or null for a row that is not a valid job (never expected from the view). */
export function toJobCardView(
  row: JobCardSource,
  runs: readonly RunSource[],
  waiting?: WaitingAsk,
): JobCardView | null {
  const { id, slug, stage, issueNumber, queuedAt, updatedAt } = row
  if (!id || !slug || !isStage(stage) || issueNumber === null || !queuedAt || !updatedAt)
    return null
  const round = row.round ?? 1
  return {
    id,
    slug,
    issueNumber,
    issueTitle: row.issueTitle ?? "",
    issueUrl: row.issueUrl ?? "",
    issueAuthor: row.issueAuthor ?? "",
    stage,
    risk: isRiskLevel(row.risk) ? row.risk : null,
    surfaces: toSurfaces(row.surfaces),
    round,
    maxRounds: row.maxRounds ?? 3,
    prUrl: row.prUrl,
    ...(typeof row.prNumber === "number" ? { prNumber: row.prNumber } : {}),
    previewUrl: row.previewUrl,
    costUsd: toNumber(row.costUsd),
    isSample: row.isSample ?? false,
    queuedAt: toIso(queuedAt),
    finishedAt: row.finishedAt ? toIso(row.finishedAt) : null,
    updatedAt: toIso(updatedAt),
    chips: roundChips(
      { round, stage, routedReviewers: row.routedReviewers },
      runs.filter((r) => r.jobId === id),
    ),
    ...(waiting ? { waiting } : {}),
  }
}

export function toJobCardViews(
  rows: readonly JobCardSource[],
  runs: readonly RunSource[],
  asks: ReadonlyMap<string, WaitingAsk> = new Map(),
): JobCardView[] {
  return rows.flatMap((row) => {
    const view = toJobCardView(row, runs, row.id ? asks.get(row.id) : undefined)
    return view ? [view] : []
  })
}

const EVENT_TITLE: Record<string, string> = {
  pr_opened: "Draft pull request opened",
  pr_merged: "Pull request merged",
  comment_posted: "Comment posted on the issue",
  label_added: "Label added",
  label_removed: "Label removed",
}

const REASON_DETAIL: Record<string, string> = {
  labeled: "The issue was labeled factory.",
  gate_failed: "The gate failed, so the builder gets another round.",
  changes_requested: "A reviewer asked for changes.",
  escalated: "The approver escalated to a human.",
}

function payloadString(payload: unknown, key: string): string | undefined {
  if (typeof payload !== "object" || payload === null) return undefined
  const value = (payload as Record<string, unknown>)[key]
  return typeof value === "string" ? value : undefined
}

/** One timeline row per event. */
export function toTimelineEntry(event: EventSource): TimelineEntry {
  const at = toIso(event.createdAt)
  const id = String(event.id)
  if (event.type === "transition" && isStage(event.toStage)) {
    const reason = payloadString(event.payload, "reason")
    const tone: StageTone = stageTone(event.toStage)
    const from = isStage(event.fromStage) ? `${STAGE_LABEL[event.fromStage]} → ` : ""
    return {
      id,
      at,
      actor: event.actor,
      title: `${from}${STAGE_LABEL[event.toStage]}`,
      tone,
      ...(reason ? { detail: REASON_DETAIL[reason] ?? reason } : {}),
    }
  }
  const label = payloadString(event.payload, "label")
  return {
    id,
    at,
    actor: event.actor,
    title: EVENT_TITLE[event.type] ?? event.type.replaceAll("_", " "),
    tone: event.type === "pr_merged" ? "merged" : "idle",
    ...(label ? { detail: label } : {}),
  }
}
