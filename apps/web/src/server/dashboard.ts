import "server-only"
import { readModel } from "@shipyard/db"
import { cache } from "react"
import { toJobCardViews, toNumber } from "@/lib/job-mapping"
import type { JobCardView } from "@/lib/view-models"
import { getDb } from "./db"

const SPARKLINE_DAYS = 14

export interface DashboardMetrics {
  jobsTotal: number
  jobsActive: number
  jobsMerged: number
  jobsRejected: number
  jobsNeedsHuman: number
  jobsEverEscalated: number
  jobsAutoMerged: number
  avgCostUsd: number
  totalCostUsd: number
  medianLeadTimeSeconds: number | null
  dailyJobs: number[]
}

/** Public KPIs (real jobs only) plus a two-week sparkline. Cached per request. */
export const getMetrics = cache(async (): Promise<DashboardMetrics> => {
  const db = getDb()
  const [m, dailyJobs] = await Promise.all([
    readModel.getMetrics(db),
    readModel.dailyJobCounts(db, SPARKLINE_DAYS, new Date()),
  ])
  return {
    jobsTotal: m.jobsTotal ?? 0,
    jobsActive: m.jobsActive ?? 0,
    jobsMerged: m.jobsMerged ?? 0,
    jobsRejected: m.jobsRejected ?? 0,
    jobsNeedsHuman: m.jobsNeedsHuman ?? 0,
    jobsEverEscalated: m.jobsEverEscalated ?? 0,
    jobsAutoMerged: m.jobsAutoMerged ?? 0,
    avgCostUsd: toNumber(m.avgCostUsd),
    totalCostUsd: toNumber(m.totalCostUsd),
    medianLeadTimeSeconds: m.medianLeadTimeSeconds,
    dailyJobs,
  }
})

/**
 * Samples are shown while the factory has no real jobs yet, so the dashboard is never empty
 * on day one; once real work exists they are hidden unless asked for.
 */
export async function resolveIncludeSamples(requested: boolean | undefined): Promise<boolean> {
  if (requested !== undefined) return requested
  const { jobsTotal } = await getMetrics()
  return jobsTotal === 0
}

/** Cards with their per-round chips, newest first. */
export const getJobCards = cache(
  async (includeSamples: boolean, limit?: number): Promise<JobCardView[]> => {
    const db = getDb()
    const rows = await readModel.listJobCards(db, {
      includeSamples,
      ...(limit === undefined ? {} : { limit }),
    })
    const runs = await readModel.listRunSummaries(
      db,
      rows.flatMap((r) => (r.id ? [r.id] : [])),
    )
    return toJobCardViews(rows, runs)
  },
)

export const getJobDetail = cache((slug: string) => readModel.getJobDetail(getDb(), slug))
