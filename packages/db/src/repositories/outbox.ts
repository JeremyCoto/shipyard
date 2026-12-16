import { and, asc, eq, inArray, lt, lte, sql } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import { OUTBOX_MAX_ATTEMPTS, outboxBackoffMs } from "../outbox-policy"
import type { OutboxRow } from "../rows"
import { outbox } from "../schema"

export interface OutboxInput {
  readonly jobId: string | null
  readonly kind: string
  readonly payload: Record<string, unknown>
  /** Same key → same effect. A duplicate enqueue is a no-op. */
  readonly idempotencyKey: string
}

/** Enqueues effects inside the caller's transaction; returns the rows actually inserted. */
export async function enqueue(db: Database, items: readonly OutboxInput[]): Promise<OutboxRow[]> {
  if (items.length === 0) return []
  return db
    .insert(outbox)
    .values(
      items.map((i) => ({
        jobId: i.jobId,
        kind: i.kind,
        payload: i.payload,
        idempotencyKey: i.idempotencyKey,
      })),
    )
    .onConflictDoNothing({ target: outbox.idempotencyKey })
    .returning()
}

/**
 * Claims up to `limit` due rows (pending or failed, next attempt reached) and marks them
 * processing. SKIP LOCKED lets concurrent processors share the queue without blocking.
 */
export async function claimDue(
  db: Database,
  limit: number,
  ids?: readonly string[],
): Promise<OutboxRow[]> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ id: outbox.id })
      .from(outbox)
      .where(
        and(
          inArray(outbox.status, ["pending", "failed"]),
          lte(outbox.nextAttemptAt, sql`now()`),
          ids && ids.length > 0 ? inArray(outbox.id, [...ids]) : undefined,
        ),
      )
      .orderBy(asc(outbox.createdAt))
      .limit(limit)
      .for("update", { skipLocked: true })
    if (due.length === 0) return []
    return (
      tx
        .update(outbox)
        // next_attempt_at doubles as the claim time while a row is processing.
        .set({
          status: "processing",
          attempts: sql`${outbox.attempts} + 1`,
          nextAttemptAt: sql`now()`,
        })
        .where(
          inArray(
            outbox.id,
            due.map((d) => d.id),
          ),
        )
        .returning()
    )
  })
}

export async function markDone(db: Database, id: string): Promise<void> {
  await db
    .update(outbox)
    .set({ status: "done", processedAt: sql`now()`, lastError: null })
    .where(eq(outbox.id, id))
}

/** Records a failure; schedules a retry with backoff or marks the row dead. Returns the new status. */
export async function markFailed(
  db: Database,
  row: Pick<OutboxRow, "id" | "attempts">,
  error: string,
  random?: () => number,
): Promise<"failed" | "dead"> {
  const dead = row.attempts >= OUTBOX_MAX_ATTEMPTS
  const delayMs = outboxBackoffMs(row.attempts, random)
  await db
    .update(outbox)
    .set({
      status: dead ? "dead" : "failed",
      lastError: error.slice(0, 2000),
      nextAttemptAt: sql`now() + make_interval(secs => ${delayMs / 1000})`,
    })
    .where(eq(outbox.id, row.id))
  return dead ? "dead" : "failed"
}

/** Rows claimed long ago and still processing (a crashed processor) go back to failed for a retry. */
export async function releaseStuck(db: Database, olderThanMinutes: number): Promise<number> {
  const rows = await db
    .update(outbox)
    .set({ status: "failed", lastError: "processor did not finish" })
    .where(
      and(
        eq(outbox.status, "processing"),
        lt(outbox.nextAttemptAt, sql`now() - make_interval(mins => ${olderThanMinutes})`),
      ),
    )
    .returning({ id: outbox.id })
  return rows.length
}

export async function listDead(db: Database, limit = 50): Promise<OutboxRow[]> {
  return db
    .select()
    .from(outbox)
    .where(eq(outbox.status, "dead"))
    .orderBy(asc(outbox.createdAt))
    .limit(limit)
}

/** Operator retry of a dead row: back to pending with a fresh attempt budget. */
export async function retryDead(db: Database, id: string): Promise<OutboxRow> {
  const [row] = await db
    .update(outbox)
    .set({ status: "pending", attempts: 0, nextAttemptAt: sql`now()`, lastError: null })
    .where(and(eq(outbox.id, id), eq(outbox.status, "dead")))
    .returning()
  if (!row) throw new DatabaseError("not_found", `dead outbox row ${id} not found`)
  return row
}
