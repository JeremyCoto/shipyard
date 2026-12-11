import type { PGlite, Results } from "@electric-sql/pglite"

/** Runs SQL as a Supabase API role inside a rolled-back transaction. */
export async function asRole(
  pg: PGlite,
  role: "anon" | "authenticated",
  sql: string,
): Promise<Results<Record<string, unknown>>> {
  return pg.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`)
    const result = await tx.query<Record<string, unknown>>(sql)
    await tx.rollback()
    return result
  })
}
