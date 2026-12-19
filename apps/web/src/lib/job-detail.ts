import { isArtifactKind, type ArtifactKind } from "@shipyard/core"
import { toIso, toNumber } from "./job-mapping"
import type { TimelineEntry } from "./view-models"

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

type StoryItem =
  { kind: "event"; entry: TimelineEntry } | { kind: "artifact"; artifact: ArtifactView }

export interface StoryRound {
  round: number
  items: StoryItem[]
}

/**
 * One timeline for the job page: stage changes and the artifacts behind them, in time order and
 * grouped by round. An artifact comes before an event written at the same instant, because the
 * artifact is what caused it. A round starts with its first artifact, so the move back to the
 * builder closes the round that failed.
 */
export function buildStory(
  events: readonly TimelineEntry[],
  artifacts: readonly ArtifactView[],
): StoryRound[] {
  const items = [
    ...artifacts.map((artifact) => ({
      at: Date.parse(artifact.at),
      rank: 0,
      item: { kind: "artifact", artifact } as const,
    })),
    ...events.map((entry) => ({
      at: Date.parse(entry.at),
      rank: 1,
      item: { kind: "event", entry } as const,
    })),
  ].sort((a, b) => a.at - b.at || a.rank - b.rank)

  const rounds: StoryRound[] = []
  for (const { item } of items) {
    const current = rounds.at(-1)
    const round = item.kind === "artifact" ? item.artifact.round : (current?.round ?? 1)
    if (!current || round > current.round) rounds.push({ round, items: [item] })
    else current.items.push(item)
  }
  return rounds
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

/** Which tab each artifact belongs to. */
export const TAB_KINDS = {
  spec: ["intake", "spec", "rejection"],
  diff: ["build"],
  gate: ["checks", "merge_checks"],
  reviews: ["review_code", "review_security", "review_ux", "review_ui", "decision", "feedback"],
} as const satisfies Record<string, readonly ArtifactKind[]>

export type ArtifactTab = keyof typeof TAB_KINDS

export function artifactsFor(artifacts: readonly ArtifactView[], tab: ArtifactTab): ArtifactView[] {
  const kinds: readonly ArtifactKind[] = TAB_KINDS[tab]
  return artifacts.filter((a) => kinds.includes(a.kind))
}
