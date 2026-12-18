import "server-only"
import { agentRunsRepo, readModel, settingsRepo } from "@shipyard/db"
import { cache } from "react"
import { isStage } from "@shipyard/core"
import { toJobCardViews, toNumber } from "@/lib/job-mapping"
import type { QueueState } from "@/lib/queue"
import { latestEscalation, waitingAsk, type WaitingAsk } from "@/lib/waiting"
import { spendCapReached } from "./factory/budget"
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
    const waitingRows = rows.filter((r) => r.stage === "needs_human" || r.stage === "needs_info")
    const waitingIds = waitingRows.flatMap((r) => (r.id ? [r.id] : []))
    const [runs, askSources, escalations] = await Promise.all([
      readModel.listRunSummaries(
        db,
        rows.flatMap((r) => (r.id ? [r.id] : [])),
      ),
      readModel.listAskSources(db, waitingIds),
      readModel.listEscalations(db, waitingIds),
    ])
    const asks = new Map<string, WaitingAsk>()
    for (const row of waitingRows) {
      if (!row.id || !isStage(row.stage)) continue
      const ask = waitingAsk(
        row.stage,
        askSources.filter((source) => source.jobId === row.id),
        latestEscalation(escalations.filter((event) => event.jobId === row.id)),
      )
      if (ask) asks.set(row.id, ask)
    }
    return toJobCardViews(rows, runs, asks)
  },
)

export const getJobDetail = cache((slug: string) => readModel.getJobDetail(getDb(), slug))

/** The factory's switches, for explaining why a queued job waits. */
export const getQueueState = cache(async (): Promise<QueueState> => {
  const db = getDb()
  const [settings, capReached] = await Promise.all([settingsRepo.get(db), spendCapReached(db)])
  return {
    paused: settings.paused,
    concurrency: settings.concurrency,
    spendCapReached: capReached,
  }
})

export interface SpendState {
  /** Real model spend across every real job, in USD. */
  spentUsd: number
  /** The lifetime cap that stops admissions; null when none is set. */
  capUsd: number | null
}

/** What the factory has spent against its lifetime cap. Sample jobs never count. */
export const getSpend = cache(async (): Promise<SpendState> => {
  const db = getDb()
  const [spentUsd, settings] = await Promise.all([
    agentRunsRepo.spendTotal(db),
    settingsRepo.get(db),
  ])
  return { spentUsd, capUsd: settings.totalBudgetUsd }
})
