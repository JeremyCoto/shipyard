import { isRiskLevel, SURFACES, type RiskLevel, type Surface } from "@shipyard/core"
import type { PipelineNodeId } from "./pipeline"
import { BOARD_COLUMNS, columnOf, type BoardColumnId } from "./stages"
import type { JobCardView } from "./view-models"

// Board filters live in the URL so a filtered view can be shared and survives a reload.

export const OUTCOMES = ["active", "needs_human", "merged", "rejected"] as const
type Outcome = (typeof OUTCOMES)[number]

export interface BoardFilters {
  risk: RiskLevel | null
  surface: Surface | null
  outcome: Outcome | null
  column: BoardColumnId | null
  query: string
  /** undefined = let the server decide (samples show until real jobs exist). */
  samples: boolean | undefined
}

type Params = Record<string, string | string[] | undefined>

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value

const oneOf = <T extends string>(list: readonly T[], value: string | undefined): T | null =>
  value !== undefined && (list as readonly string[]).includes(value) ? (value as T) : null

const MAX_QUERY = 100

/** Unknown or malformed values are ignored rather than rejected. */
export function parseBoardFilters(params: Params): BoardFilters {
  const risk = first(params.risk)
  const samples = first(params.samples)
  return {
    risk: isRiskLevel(risk) ? risk : null,
    surface: oneOf(SURFACES, first(params.surface)),
    outcome: oneOf(OUTCOMES, first(params.outcome)),
    column: oneOf(
      BOARD_COLUMNS.map((c) => c.id),
      first(params.column),
    ),
    query: (first(params.q) ?? "").trim().slice(0, MAX_QUERY),
    samples: samples === "1" ? true : samples === "0" ? false : undefined,
  }
}

/** The query string for a set of filters (empty values are left out). */
export function serializeBoardFilters(filters: BoardFilters): string {
  const params = new URLSearchParams()
  if (filters.risk) params.set("risk", filters.risk)
  if (filters.surface) params.set("surface", filters.surface)
  if (filters.outcome) params.set("outcome", filters.outcome)
  if (filters.column) params.set("column", filters.column)
  if (filters.query) params.set("q", filters.query)
  if (filters.samples !== undefined) params.set("samples", filters.samples ? "1" : "0")
  return params.toString()
}

function outcomeOf(job: JobCardView): Outcome {
  if (job.stage === "merged") return "merged"
  if (job.stage === "rejected") return "rejected"
  if (job.stage === "needs_human" || job.stage === "needs_info") return "needs_human"
  return "active"
}

export function applyBoardFilters(
  jobs: readonly JobCardView[],
  filters: BoardFilters,
): JobCardView[] {
  const query = filters.query.toLowerCase()
  return jobs.filter(
    (job) =>
      (!filters.risk || job.risk === filters.risk) &&
      (!filters.surface || job.surfaces.includes(filters.surface)) &&
      (!filters.outcome || outcomeOf(job) === filters.outcome) &&
      (!filters.column || columnOf(job.stage) === filters.column) &&
      (!query ||
        job.issueTitle.toLowerCase().includes(query) ||
        `#${String(job.issueNumber)}`.includes(query) ||
        job.issueAuthor.toLowerCase().includes(query)),
  )
}

export function hasActiveFilters(filters: BoardFilters): boolean {
  return Boolean(
    filters.risk ?? filters.surface ?? filters.outcome ?? filters.column ?? (filters.query || null),
  )
}

export function groupByColumn(jobs: readonly JobCardView[]): Record<BoardColumnId, JobCardView[]> {
  const groups = Object.fromEntries(
    BOARD_COLUMNS.map((c) => [c.id, [] as JobCardView[]]),
  ) as Record<BoardColumnId, JobCardView[]>
  for (const job of jobs) groups[columnOf(job.stage)].push(job)
  return groups
}

/** Pipeline nodes and board columns match one to one, except Merge, which is the Done column. */
export function nodeToColumn(node: PipelineNodeId): BoardColumnId {
  return node === "merge" ? "done" : node
}

export function columnToNode(column: BoardColumnId | null): PipelineNodeId | null {
  if (column === null) return null
  return column === "done" ? "merge" : column
}
