import type { ReviewerKind, RiskLevel, Stage, Surface } from "@shipyard/core"

/** The verdict a chip shows for one check in the current round. */
export type ChipVerdict = "pass" | "fail" | "changes" | "running" | "pending"

export interface RoundChip {
  check: "gate" | ReviewerKind
  verdict: ChipVerdict
}

/** One job as the board and lists show it (mirrors `public_job_cards`). */
export interface JobCardView {
  id: string
  slug: string
  issueNumber: number
  issueTitle: string
  issueUrl: string
  issueAuthor: string
  stage: Stage
  risk: RiskLevel | null
  surfaces: readonly Surface[]
  round: number
  maxRounds: number
  prUrl: string | null
  previewUrl: string | null
  costUsd: number
  isSample: boolean
  queuedAt: string
  finishedAt: string | null
  updatedAt: string
  chips: readonly RoundChip[]
}

export interface TimelineEntry {
  id: string
  at: string
  actor: string
  title: string
  detail?: string
  tone: StageTone
}

/** Visual tone shared by pipeline nodes, badges and chips. */
export type StageTone = "idle" | "running" | "pass" | "changes" | "human" | "merged" | "rejected"
