import type { readModel } from "@shipyard/db"
import { toArtifactViews } from "./job-detail"
import { toIso, toNumber } from "./job-mapping"
import { buildFrames, toReplayRuns, type ReplayFrame, type ReplayRun } from "./replay"

/** Bumped only when a field changes meaning or goes away; new fields keep the version. */
export const REPLAY_EXPORT_FORMAT = "shipyard.replay/v1"

/**
 * A recorded job as a self-contained JSON document: the same frames, runs and artifacts the
 * Replay page plays, and nothing the page does not already show.
 */
export interface ReplayExport {
  format: typeof REPLAY_EXPORT_FORMAT
  exportedAt: string
  job: {
    slug: string
    issueNumber: number
    title: string
    issueUrl: string | null
    pullRequestUrl: string | null
    stage: string
    risk: string | null
    rounds: number
    costUsd: number
    sample: boolean
    queuedAt: string
    finishedAt: string | null
  }
  frames: ReplayFrame[]
  runs: ReplayRun[]
  artifacts: {
    kind: string
    round: number
    at: string
    headline: string | null
    summary: string[]
    content: string
  }[]
}

/** Undefined when the job has never been queued, so there is nothing to play. */
export function buildReplayExport(
  detail: readModel.JobDetail,
  exportedAt: Date,
): ReplayExport | undefined {
  const { job } = detail
  if (!job.slug || job.issueNumber === null || !job.queuedAt) return undefined
  return {
    format: REPLAY_EXPORT_FORMAT,
    exportedAt: exportedAt.toISOString(),
    job: {
      slug: job.slug,
      issueNumber: job.issueNumber,
      title: job.issueTitle ?? "",
      issueUrl: job.issueUrl,
      pullRequestUrl: job.prUrl,
      stage: job.stage ?? "queued",
      risk: job.risk,
      rounds: job.round ?? 1,
      costUsd: toNumber(job.costUsd),
      sample: job.isSample === true,
      queuedAt: toIso(job.queuedAt),
      finishedAt: job.finishedAt ? toIso(job.finishedAt) : null,
    },
    frames: buildFrames(job.queuedAt, detail.events),
    runs: toReplayRuns(detail.runs),
    artifacts: toArtifactViews(detail.artifacts).map((a) => ({
      kind: a.kind,
      round: a.round,
      at: a.at,
      headline: a.headline,
      summary: a.summary,
      content: a.content,
    })),
  }
}
