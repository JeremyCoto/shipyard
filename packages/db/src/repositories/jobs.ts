import type { Stage } from "@shipyard/core"
import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError, postgresMessage } from "../errors"
import type { JobRow, NewJob } from "../rows"
import { jobs } from "../schema"

/** Stages that occupy a concurrency slot (an agent or the gate may be running). */
export const ACTIVE_STAGES = [
  "intake",
  "spec",
  "build",
  "gate",
  "review",
  "approve",
  "merging",
] as const satisfies Stage[]

export async function findById(db: Database, id: string): Promise<JobRow | undefined> {
  const [row] = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1)
  return row
}

export async function findBySlug(db: Database, slug: string): Promise<JobRow | undefined> {
  const [row] = await db.select().from(jobs).where(eq(jobs.slug, slug)).limit(1)
  return row
}

/** The live (non-terminal) job for an issue, if any. */
export async function findLiveByIssue(db: Database, repositoryId: string, issueNumber: number) {
  const [row] = await db
    .select()
    .from(jobs)
    .where(
      and(
        eq(jobs.repositoryId, repositoryId),
        eq(jobs.issueNumber, issueNumber),
        notInArray(jobs.stage, ["merged", "rejected"]),
      ),
    )
    .limit(1)
  return row
}

/** The live job whose pull request is `prNumber`. */
export async function findLiveByPr(db: Database, repositoryId: string, prNumber: number) {
  const [row] = await db
    .select()
    .from(jobs)
    .where(
      and(
        eq(jobs.repositoryId, repositoryId),
        eq(jobs.prNumber, prNumber),
        notInArray(jobs.stage, ["merged", "rejected"]),
      ),
    )
    .limit(1)
  return row
}

/** The most recent job built on `branch` (deployments report a branch, not a job). */
export async function findLatestByBranch(db: Database, repositoryId: string, branch: string) {
  const [row] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.repositoryId, repositoryId), eq(jobs.branch, branch)))
    .orderBy(desc(jobs.createdAt))
    .limit(1)
  return row
}

/** The newest job whose branch head is `sha`, for events that name a commit, not a branch. */
export async function findLatestByHeadSha(db: Database, repositoryId: string, sha: string) {
  const [row] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.repositoryId, repositoryId), eq(jobs.headSha, sha)))
    .orderBy(desc(jobs.createdAt))
    .limit(1)
  return row
}

/** Locks the job row until the surrounding transaction ends. Use inside `db.transaction`. */
export async function lockById(db: Database, id: string): Promise<JobRow> {
  const [row] = await db.select().from(jobs).where(eq(jobs.id, id)).for("update").limit(1)
  if (!row) throw new DatabaseError("not_found", `job ${id} not found`)
  return row
}

export async function create(db: Database, values: NewJob): Promise<JobRow> {
  const [row] = await db.insert(jobs).values(values).returning()
  if (!row) throw new DatabaseError("conflict", `could not create job ${values.slug}`)
  return row
}

type JobPatch = Partial<
  Pick<
    JobRow,
    | "risk"
    | "surfaces"
    | "rescoped"
    | "branch"
    | "prNumber"
    | "prUrl"
    | "headSha"
    | "previewUrl"
    | "routedReviewers"
    | "issueTitle"
  >
>

/** Updates non-stage fields. Stage, round and max_rounds change only through {@link transition}. */
export async function update(db: Database, id: string, patch: JobPatch): Promise<JobRow> {
  const [row] = await db.update(jobs).set(patch).where(eq(jobs.id, id)).returning()
  if (!row) throw new DatabaseError("not_found", `job ${id} not found`)
  return row
}

export interface TransitionInput {
  readonly jobId: string
  readonly to: Stage
  readonly actor: string
  readonly payload?: Record<string, unknown>
  readonly round?: number
  readonly maxRounds?: number
}

/** Moves a job through the `transition_job` RPC, which rejects edges not in `allowed_transitions`. */
export async function transition(db: Database, input: TransitionInput): Promise<JobRow> {
  try {
    await db.execute(
      sql`select 1 from public.transition_job(
        ${input.jobId}::uuid,
        ${input.to}::public.job_stage,
        ${input.actor},
        ${JSON.stringify(input.payload ?? {})}::jsonb,
        ${input.round ?? null}::integer,
        ${input.maxRounds ?? null}::integer
      )`,
    )
  } catch (error) {
    throw new DatabaseError("transition_rejected", postgresMessage(error), { cause: error })
  }
  const row = await findById(db, input.jobId)
  if (!row) throw new DatabaseError("not_found", `job ${input.jobId} not found`)
  return row
}

/** Real jobs currently using a concurrency slot. Sample jobs never hold one. */
export async function countActive(db: Database): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobs)
    .where(and(inArray(jobs.stage, ACTIVE_STAGES), eq(jobs.isSample, false)))
  return row?.count ?? 0
}

/** Oldest real queued jobs first. */
export async function listQueued(db: Database, limit: number): Promise<JobRow[]> {
  return db
    .select()
    .from(jobs)
    .where(and(eq(jobs.stage, "queued"), eq(jobs.isSample, false)))
    .orderBy(asc(jobs.queuedAt))
    .limit(limit)
}

/** Recomputes the job's cost as the sum of its agent runs. */
export async function refreshCost(db: Database, id: string): Promise<void> {
  await db.execute(
    sql`update public.jobs set cost_usd = coalesce(
      (select sum(cost_usd) from public.agent_runs where job_id = ${id}::uuid), 0
    ) where id = ${id}::uuid`,
  )
}
