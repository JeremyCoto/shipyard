import type { AgentRole } from "@shipyard/core"
import { and, asc, eq, gte, inArray, lt, or, sql } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import type { AgentRunRow } from "../rows"
import { agentRuns, jobs } from "../schema"

export interface NewAgentRun {
  readonly jobId: string
  readonly round: number
  readonly role: AgentRole
  readonly model: string | null
  readonly attempt?: number
}

export async function create(db: Database, input: NewAgentRun): Promise<AgentRunRow> {
  const [row] = await db
    .insert(agentRuns)
    .values({
      jobId: input.jobId,
      round: input.round,
      role: input.role,
      model: input.model,
      attempt: input.attempt ?? 1,
    })
    .returning()
  if (!row) throw new DatabaseError("conflict", "could not create agent run")
  return row
}

export async function findById(db: Database, id: string): Promise<AgentRunRow | undefined> {
  const [row] = await db.select().from(agentRuns).where(eq(agentRuns.id, id)).limit(1)
  return row
}

/** Locks the run row until the surrounding transaction ends. */
export async function lockById(db: Database, id: string): Promise<AgentRunRow> {
  const [row] = await db.select().from(agentRuns).where(eq(agentRuns.id, id)).for("update").limit(1)
  if (!row) throw new DatabaseError("not_found", `agent run ${id} not found`)
  return row
}

export async function markRunning(
  db: Database,
  id: string,
  github: { runId: number; runUrl: string },
): Promise<AgentRunRow> {
  const [row] = await db
    .update(agentRuns)
    .set({
      status: "running",
      githubRunId: github.runId,
      githubRunUrl: github.runUrl,
      startedAt: sql`coalesce(${agentRuns.startedAt}, now())`,
    })
    .where(eq(agentRuns.id, id))
    .returning()
  if (!row) throw new DatabaseError("not_found", `agent run ${id} not found`)
  return row
}

export interface RunOutcome {
  readonly status: "succeeded" | "failed" | "cancelled"
  readonly verdict?: string | null
  readonly inputTokens?: number
  readonly outputTokens?: number
  readonly cacheReadTokens?: number
  readonly cacheWriteTokens?: number
  readonly costUsd?: number
  readonly durationMs?: number | null
  readonly error?: string | null
  /** What actually answered, when it differs from the routed model (e.g. `simulated`). */
  readonly model?: string | null
}

export async function finish(db: Database, id: string, outcome: RunOutcome): Promise<AgentRunRow> {
  const [row] = await db
    .update(agentRuns)
    .set({
      status: outcome.status,
      verdict: outcome.verdict ?? null,
      inputTokens: outcome.inputTokens ?? 0,
      outputTokens: outcome.outputTokens ?? 0,
      cacheReadTokens: outcome.cacheReadTokens ?? 0,
      cacheWriteTokens: outcome.cacheWriteTokens ?? 0,
      costUsd: (outcome.costUsd ?? 0).toFixed(6),
      durationMs: outcome.durationMs ?? null,
      error: outcome.error ?? null,
      ...(outcome.model === undefined ? {} : { model: outcome.model }),
      finishedAt: sql`now()`,
    })
    .where(eq(agentRuns.id, id))
    .returning()
  if (!row) throw new DatabaseError("not_found", `agent run ${id} not found`)
  return row
}

export async function listByJob(db: Database, jobId: string): Promise<AgentRunRow[]> {
  return db
    .select()
    .from(agentRuns)
    .where(eq(agentRuns.jobId, jobId))
    .orderBy(asc(agentRuns.createdAt))
}

/** Queued or running runs of a job for a role and round. */
export async function listActive(db: Database, jobId: string, role: AgentRole, round: number) {
  return db
    .select()
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.jobId, jobId),
        eq(agentRuns.role, role),
        eq(agentRuns.round, round),
        inArray(agentRuns.status, ["queued", "running"]),
      ),
    )
}

/** The run a GitHub Actions run is bound to, once its runner has called start. */
export async function findByGithubRunId(db: Database, githubRunId: number) {
  const [row] = await db
    .select()
    .from(agentRuns)
    .where(eq(agentRuns.githubRunId, githubRunId))
    .limit(1)
  return row
}

/**
 * Real runs dispatched but never started within `minutes`: the workflow failed before reporting
 * in. Sample jobs are frozen examples and never time out.
 */
export async function listNeverStarted(db: Database, minutes: number): Promise<AgentRunRow[]> {
  const rows = await db
    .select({ run: agentRuns })
    .from(agentRuns)
    .innerJoin(jobs, eq(jobs.id, agentRuns.jobId))
    .where(
      and(
        eq(agentRuns.status, "queued"),
        eq(jobs.isSample, false),
        lt(agentRuns.createdAt, sql`now() - make_interval(mins => ${minutes})`),
      ),
    )
  return rows.map((r) => r.run)
}

/** Real running runs that exceeded their role's timeout. Sample jobs never time out. */
export async function listTimedOut(
  db: Database,
  timeoutsMinutes: Readonly<Record<AgentRole, number>>,
): Promise<AgentRunRow[]> {
  const conditions = Object.entries(timeoutsMinutes).map(([role, minutes]) =>
    and(
      eq(agentRuns.role, role as AgentRole),
      lt(agentRuns.startedAt, sql`now() - make_interval(mins => ${minutes})`),
    ),
  )
  const rows = await db
    .select({ run: agentRuns })
    .from(agentRuns)
    .innerJoin(jobs, eq(jobs.id, agentRuns.jobId))
    .where(and(eq(agentRuns.status, "running"), eq(jobs.isSample, false), or(...conditions)))
  return rows.map((r) => r.run)
}

/** USD spent by real runs that finished at or after `since`. Sample runs cost nothing. */
/** Every real run's cost since the factory started: what the lifetime cap is checked against. */
export async function spendTotal(db: Database): Promise<number> {
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${agentRuns.costUsd}), 0)` })
    .from(agentRuns)
    .innerJoin(jobs, eq(jobs.id, agentRuns.jobId))
    .where(eq(jobs.isSample, false))
  return Number(row?.total ?? 0)
}

export async function spendSince(db: Database, since: Date): Promise<number> {
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${agentRuns.costUsd}), 0)` })
    .from(agentRuns)
    .innerJoin(jobs, eq(jobs.id, agentRuns.jobId))
    .where(and(gte(agentRuns.finishedAt, since.toISOString()), eq(jobs.isSample, false)))
  return Number(row?.total ?? 0)
}
