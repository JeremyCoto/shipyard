import { and, count, desc, eq, gte, isNull, sql } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import type { TryRequestRow } from "../rows"
import { tryRequests } from "../schema"

/**
 * Serialises /try requests until the surrounding transaction ends, so two clicks cannot both pass
 * the per-account and daily limits. Use inside `db.transaction`.
 */
export async function lockRequests(db: Database): Promise<void> {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('shipyard:try'))`)
}

/** Requests made since a moment, by everyone or by one account. */
export async function countSince(db: Database, since: Date, userId?: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(tryRequests)
    .where(
      and(
        gte(tryRequests.createdAt, since.toISOString()),
        userId === undefined ? undefined : eq(tryRequests.userId, userId),
      ),
    )
  return row?.n ?? 0
}

/** An account's most recent request, if any. */
export async function latestFor(db: Database, userId: string): Promise<TryRequestRow | undefined> {
  const [row] = await db
    .select()
    .from(tryRequests)
    .where(eq(tryRequests.userId, userId))
    .orderBy(desc(tryRequests.createdAt))
    .limit(1)
  return row
}

export async function create(
  db: Database,
  input: { userId: string; githubLogin: string; templateId: string },
): Promise<TryRequestRow> {
  const [row] = await db.insert(tryRequests).values(input).returning()
  if (!row) throw new DatabaseError("not_found", "try request was not inserted")
  return row
}

/** Records the issue GitHub opened for a request. */
export async function setIssue(db: Database, id: string, issueNumber: number): Promise<void> {
  await db.update(tryRequests).set({ issueNumber }).where(eq(tryRequests.id, id))
}

/** Drops a request GitHub never accepted, which gives the account its attempt back. */
export async function remove(db: Database, id: string): Promise<void> {
  await db.delete(tryRequests).where(eq(tryRequests.id, id))
}

/** Points the request behind an issue at the job the webhook created for it. */
export async function linkJob(db: Database, issueNumber: number, jobId: string): Promise<void> {
  await db
    .update(tryRequests)
    .set({ jobId })
    .where(and(eq(tryRequests.issueNumber, issueNumber), isNull(tryRequests.jobId)))
}

export async function listRecent(db: Database, limit = 25): Promise<TryRequestRow[]> {
  return db.select().from(tryRequests).orderBy(desc(tryRequests.createdAt)).limit(limit)
}
