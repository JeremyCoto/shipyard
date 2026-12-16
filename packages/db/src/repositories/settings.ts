import { eq, sql } from "drizzle-orm"
import type { Database } from "../client"
import { DatabaseError } from "../errors"
import { factorySettings } from "../schema"

export interface FactorySettings {
  readonly paused: boolean
  readonly concurrency: number
  readonly dailyBudgetUsd: number
  /** Lifetime cap on real jobs' model spend; null means no cap. */
  readonly totalBudgetUsd: number | null
  readonly updatedAt: string
  readonly updatedBy: string | null
}

export async function get(db: Database): Promise<FactorySettings> {
  const [row] = await db.select().from(factorySettings).where(eq(factorySettings.id, true)).limit(1)
  if (!row) throw new DatabaseError("not_found", "factory_settings row is missing")
  return {
    ...row,
    dailyBudgetUsd: Number(row.dailyBudgetUsd),
    totalBudgetUsd: row.totalBudgetUsd === null ? null : Number(row.totalBudgetUsd),
  }
}

export async function update(
  db: Database,
  patch: Partial<
    Pick<FactorySettings, "paused" | "concurrency" | "dailyBudgetUsd" | "totalBudgetUsd">
  >,
  updatedBy: string,
): Promise<FactorySettings> {
  const { dailyBudgetUsd, totalBudgetUsd, ...rest } = patch
  await db
    .update(factorySettings)
    .set({
      ...rest,
      ...(dailyBudgetUsd === undefined ? {} : { dailyBudgetUsd: dailyBudgetUsd.toFixed(2) }),
      ...(totalBudgetUsd === undefined
        ? {}
        : { totalBudgetUsd: totalBudgetUsd === null ? null : totalBudgetUsd.toFixed(2) }),
      updatedBy,
    })
    .where(eq(factorySettings.id, true))
  return get(db)
}

/**
 * Serialises job admission until the surrounding transaction ends, so concurrent requests cannot
 * both take the last concurrency slot. Use inside `db.transaction`.
 */
export async function lockAdmission(db: Database): Promise<void> {
  await db.execute(sql`select pg_advisory_xact_lock(hashtext('shipyard:admission'))`)
}
