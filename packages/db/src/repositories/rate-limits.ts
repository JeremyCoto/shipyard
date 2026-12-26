import { sql } from "drizzle-orm"
import type { Database } from "../client"

/**
 * Counts one hit for `key` in the current fixed window and says whether it is still within
 * `limit`. The count happens in one statement, so concurrent hits are never lost.
 */
export async function hit(
  db: Database,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  const result = await db.execute(
    sql`select public.hit_rate_limit(${key}, ${limit}, ${windowSeconds}) as allowed`,
  )
  return firstRow(result)?.allowed === true
}

/** Drops windows older than a day; returns how many rows went. */
export async function prune(db: Database): Promise<number> {
  const result = await db.execute(sql`select public.prune_rate_limits() as removed`)
  return Number(firstRow(result)?.removed ?? 0)
}

/** postgres.js returns the rows as an array, PGlite as `{ rows }`; both drivers run this code. */
function firstRow(result: unknown): Record<string, unknown> | undefined {
  const rows: unknown = Array.isArray(result) ? result : (result as { rows?: unknown } | null)?.rows
  if (!Array.isArray(rows)) return undefined
  const first: unknown = rows[0]
  return typeof first === "object" && first !== null
    ? (first as Record<string, unknown>)
    : undefined
}
