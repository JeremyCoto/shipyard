import { isArtifactKind, type ArtifactKind } from "@shipyard/core"
import { toIso, toNumber } from "./job-mapping"

// Shapes the job page needs beyond the card: artifacts by round and the agent run table.

export interface ArtifactSource {
  id: string
  round: number
  kind: string
  contentMd: string
  header: unknown
  summary: string[] | null
  createdAt: string
}

export interface ArtifactView {
  id: string
  round: number
  kind: ArtifactKind
  content: string
  summary: string[]
  headline: string | null
  at: string
}

const HEADLINE_KEYS = ["decision", "verdict", "gate", "status"] as const

/** The one header value that says how the step went, such as ACCEPT, PASS or CHANGES. */
export function artifactHeadline(header: unknown): string | null {
  if (typeof header !== "object" || header === null) return null
  for (const key of HEADLINE_KEYS) {
    const value = (header as Record<string, unknown>)[key]
    if (typeof value === "string" && value) return value
  }
  return null
}

export function toArtifactViews(rows: readonly ArtifactSource[]): ArtifactView[] {
  return rows.flatMap((row) =>
    isArtifactKind(row.kind)
      ? [
          {
            id: row.id,
            round: row.round,
            kind: row.kind,
            content: row.contentMd,
            summary: row.summary ?? [],
            headline: artifactHeadline(row.header),
            at: toIso(row.createdAt),
          },
        ]
      : [],
  )
}

/** Artifacts grouped by round, in round order. */
export function groupByRound<T extends { round: number }>(
  items: readonly T[],
): { round: number; items: T[] }[] {
  const rounds = [...new Set(items.map((i) => i.round))].sort((a, b) => a - b)
  return rounds.map((round) => ({ round, items: items.filter((i) => i.round === round) }))
}

export interface RunSourceRow {
  id: string
  round: number
  role: string
  model: string | null
  status: string
  verdict: string | null
  attempt: number
  githubRunUrl: string | null
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  costUsd: string
  durationMs: number | null
}

export interface RunRow {
  id: string
  round: number
  role: string
  model: string
  outcome: string
  tokens: number
  costUsd: number
  durationSeconds: number | null
  runUrl: string | null
}

const ROLE_LABEL: Record<string, string> = {
  intake: "Intake",
  spec_writer: "Spec writer",
  builder: "Builder",
  gate: "Gate",
  reviewer_code: "Code review",
  reviewer_security: "Security review",
  reviewer_ux: "UX review",
  reviewer_ui: "UI review",
  approver: "Approver",
}

export function toRunRows(rows: readonly RunSourceRow[]): RunRow[] {
  return rows.map((r) => ({
    id: r.id,
    round: r.round,
    role: `${ROLE_LABEL[r.role] ?? r.role}${r.attempt > 1 ? ` (attempt ${String(r.attempt)})` : ""}`,
    model: r.model ?? (r.role === "gate" ? "script" : "—"),
    outcome: r.verdict ?? r.status,
    tokens: r.inputTokens + r.outputTokens + r.cacheReadTokens + r.cacheWriteTokens,
    costUsd: toNumber(r.costUsd),
    durationSeconds: r.durationMs === null ? null : r.durationMs / 1000,
    runUrl: r.githubRunUrl,
  }))
}
