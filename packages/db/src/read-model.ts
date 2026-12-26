import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import type { Database } from "./client"
import {
  agentRuns,
  artifacts,
  jobEvents,
  publicJobCards,
  publicJobDetail,
  publicMetrics,
} from "./schema"

// Read side of the public dashboard. Reads only the public views and the tables RLS already
// exposes to anyone, so nothing here can leak private data even though the server connects
// with full rights.

export type JobCardRow = typeof publicJobCards.$inferSelect
export type JobDetailRow = typeof publicJobDetail.$inferSelect
export type MetricsRow = typeof publicMetrics.$inferSelect

export interface RunSummaryRow {
  jobId: string
  round: number
  role: string
  status: string
  verdict: string | null
}

const BOARD_LIMIT = 200

/** Most recently updated jobs first. */
export async function listJobCards(
  db: Database,
  options: { includeSamples: boolean; limit?: number },
): Promise<JobCardRow[]> {
  const query = db.select().from(publicJobCards)
  const filtered = options.includeSamples ? query : query.where(eq(publicJobCards.isSample, false))
  return filtered.orderBy(desc(publicJobCards.updatedAt)).limit(options.limit ?? BOARD_LIMIT)
}

/** Role, status and verdict of every run of the given jobs, for the per-round chips. */
export async function listRunSummaries(
  db: Database,
  jobIds: readonly string[],
): Promise<RunSummaryRow[]> {
  if (jobIds.length === 0) return []
  return db
    .select({
      jobId: agentRuns.jobId,
      round: agentRuns.round,
      role: agentRuns.role,
      status: agentRuns.status,
      verdict: agentRuns.verdict,
    })
    .from(agentRuns)
    .where(inArray(agentRuns.jobId, [...jobIds]))
    .orderBy(asc(agentRuns.startedAt))
}

export interface AskSourceRow {
  jobId: string
  kind: string
  content: string
}

const ASK_KINDS = ["intake", "build", "decision"] as const

/**
 * The artifacts that explain why the given jobs wait on a person (intake's questions, a blocked
 * build, the approver's escalation), oldest first.
 */
export async function listAskSources(
  db: Database,
  jobIds: readonly string[],
): Promise<AskSourceRow[]> {
  if (jobIds.length === 0) return []
  return db
    .select({ jobId: artifacts.jobId, kind: artifacts.kind, content: artifacts.contentMd })
    .from(artifacts)
    .where(and(inArray(artifacts.jobId, [...jobIds]), inArray(artifacts.kind, [...ASK_KINDS])))
    .orderBy(asc(artifacts.createdAt))
}

export interface EscalationRow {
  jobId: string
  toStage: string | null
  payload: unknown
}

/** Every move into `needs_human` for these jobs, oldest first: the last one says why each waits. */
export async function listEscalations(
  db: Database,
  jobIds: readonly string[],
): Promise<EscalationRow[]> {
  if (jobIds.length === 0) return []
  return db
    .select({ jobId: jobEvents.jobId, toStage: jobEvents.toStage, payload: jobEvents.payload })
    .from(jobEvents)
    .where(and(inArray(jobEvents.jobId, [...jobIds]), eq(jobEvents.toStage, "needs_human")))
    .orderBy(asc(jobEvents.id))
}

/** Public KPIs; samples are excluded by the view itself. */
export async function getMetrics(db: Database): Promise<MetricsRow> {
  const [row] = await db.select().from(publicMetrics)
  if (!row) throw new Error("public_metrics returned no row")
  return row
}

/** Real (non-sample) jobs queued per UTC day for the last `days` days, oldest first. */
export async function dailyJobCounts(db: Database, days: number, now: Date): Promise<number[]> {
  const since = new Date(now.getTime() - (days - 1) * 86_400_000)
  since.setUTCHours(0, 0, 0, 0)
  const rows = await db
    .select({
      day: sql<string>`to_char(${publicJobCards.queuedAt} at time zone 'utc', 'YYYY-MM-DD')`,
      count: sql<number>`count(*)::int`,
    })
    .from(publicJobCards)
    .where(
      and(
        eq(publicJobCards.isSample, false),
        sql`${publicJobCards.queuedAt} >= ${since.toISOString()}`,
      ),
    )
    .groupBy(sql`1`)
  const byDay = new Map(rows.map((r) => [r.day, r.count]))
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10)
    return byDay.get(day) ?? 0
  })
}

export interface JobDetail {
  job: JobDetailRow
  events: (typeof jobEvents.$inferSelect)[]
  artifacts: (typeof artifacts.$inferSelect)[]
  runs: (typeof agentRuns.$inferSelect)[]
}

/** Everything the job page and the replay need, or undefined for an unknown slug. */
export async function getJobDetail(db: Database, slug: string): Promise<JobDetail | undefined> {
  const [job] = await db.select().from(publicJobDetail).where(eq(publicJobDetail.slug, slug))
  if (!job?.id) return undefined
  const [events, arts, runs] = await Promise.all([
    db.select().from(jobEvents).where(eq(jobEvents.jobId, job.id)).orderBy(asc(jobEvents.id)),
    db
      .select()
      .from(artifacts)
      .where(eq(artifacts.jobId, job.id))
      .orderBy(asc(artifacts.createdAt)),
    db
      .select()
      .from(agentRuns)
      .where(eq(agentRuns.jobId, job.id))
      .orderBy(asc(agentRuns.startedAt)),
  ])
  return { job, events, artifacts: arts, runs }
}

/** Slugs for the sitemap and replay links; sample jobs only when asked for. */
export async function listSlugs(
  db: Database,
  options: { includeSamples: boolean } = { includeSamples: true },
): Promise<{ slug: string; updatedAt: string }[]> {
  const query = db
    .select({ slug: publicJobCards.slug, updatedAt: publicJobCards.updatedAt })
    .from(publicJobCards)
  const rows = await (
    options.includeSamples ? query : query.where(eq(publicJobCards.isSample, false))
  )
    .orderBy(desc(publicJobCards.updatedAt))
    .limit(BOARD_LIMIT)
  return rows.flatMap((r) =>
    r.slug && r.updatedAt ? [{ slug: r.slug, updatedAt: r.updatedAt }] : [],
  )
}
