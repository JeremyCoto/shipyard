import type { ReviewerKind, RiskLevel, Stage, Surface } from "@shipyard/core"
import type { WaitingAsk } from "./waiting"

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
  /** Set once the pull request is open. */
  prNumber?: number
  previewUrl: string | null
  costUsd: number
  isSample: boolean
  queuedAt: string
  finishedAt: string | null
  updatedAt: string
  chips: readonly RoundChip[]
  /** Why the job waits on a person and what it asks; only for jobs that wait. */
  waiting?: WaitingAsk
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
