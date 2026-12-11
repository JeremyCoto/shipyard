import { REVIEWER_KINDS, type ReviewerKind, type Stage } from "@shipyard/core"
import { STAGE_HINT } from "./stages"
import type { JobCardView, StageTone } from "./view-models"

export const PIPELINE_NODES = [
  { id: "intake", label: "Intake", hint: STAGE_HINT.intake },
  { id: "spec", label: "Spec writer", hint: STAGE_HINT.spec },
  { id: "build", label: "Builder", hint: STAGE_HINT.build },
  { id: "gate", label: "Gate", hint: STAGE_HINT.gate },
  { id: "review", label: "Reviewers", hint: STAGE_HINT.review },
  { id: "approve", label: "Approver", hint: STAGE_HINT.approve },
  { id: "merge", label: "Merge", hint: STAGE_HINT.merging },
  { id: "needs_human", label: "Needs human", hint: STAGE_HINT.needs_human },
] as const

export type PipelineNodeId = (typeof PIPELINE_NODES)[number]["id"]

export interface PipelineNodeState {
  count: number
  tone: StageTone
}

export interface PipelineState {
  nodes: Record<PipelineNodeId, PipelineNodeState>
  reviewers: Record<ReviewerKind, StageTone>
}

/** Which node a job sits on; rejected jobs leave the line. */
export function nodeOf(stage: Stage): PipelineNodeId | null {
  switch (stage) {
    case "queued":
    case "intake":
    case "needs_info":
      return "intake"
    case "merging":
    case "merged":
      return "merge"
    case "rejected":
      return null
    default:
      return stage
  }
}

const REVIEW_PRIORITY: readonly StageTone[] = ["changes", "running", "pass"]

/** Live counts and tones for the diagram, derived from the current jobs. */
export function pipelineState(jobs: readonly JobCardView[]): PipelineState {
  const nodes = Object.fromEntries(
    PIPELINE_NODES.map(({ id }) => [id, { count: 0, tone: "idle" }]),
  ) as Record<PipelineNodeId, PipelineNodeState>

  for (const job of jobs) {
    const id = nodeOf(job.stage)
    if (id === null) continue
    const node = nodes[id]
    node.count += 1
    if (id === "needs_human") node.tone = "human"
    else if (job.stage === "merged") node.tone = node.tone === "idle" ? "merged" : node.tone
    else node.tone = "running"
  }

  const reviewers = Object.fromEntries(REVIEWER_KINDS.map((k) => [k, "idle"])) as Record<
    ReviewerKind,
    StageTone
  >
  for (const job of jobs) {
    if (job.stage !== "review") continue
    for (const chip of job.chips) {
      if (chip.check === "gate" || chip.verdict === "pending") continue
      const tone: StageTone =
        chip.verdict === "changes" ? "changes" : chip.verdict === "pass" ? "pass" : "running"
      const current = reviewers[chip.check]
      if (current === "idle" || REVIEW_PRIORITY.indexOf(tone) < REVIEW_PRIORITY.indexOf(current)) {
        reviewers[chip.check] = tone
      }
    }
  }
  return { nodes, reviewers }
}
