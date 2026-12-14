import type { PGlite } from "@electric-sql/pglite"
import type { Sql } from "postgres"

type ApiRole = "anon" | "authenticated" | "service_role"
type Row = Record<string, unknown>

/**
 * Runs statements in one transaction that is always rolled back, optionally as an API role.
 * The same RLS and transition suites run on PGlite and on the real project through this.
 */
export interface SqlHarness {
  run(statements: readonly string[], role?: ApiRole): Promise<Row[][]>
}

class Rollback extends Error {}

export function pgliteHarness(pg: PGlite): SqlHarness {
  return {
    run: (statements, role) =>
      pg.transaction(async (tx) => {
        if (role) await tx.exec(`set local role ${role}`)
        const results: Row[][] = []
        for (const statement of statements) results.push((await tx.query<Row>(statement)).rows)
        await tx.rollback()
        return results
      }),
  }
}

export function postgresHarness(sql: Sql): SqlHarness {
  return {
    run: async (statements, role) => {
      const results: Row[][] = []
      try {
        await sql.begin(async (tx) => {
          if (role) await tx.unsafe(`set local role ${role}`)
          for (const statement of statements) results.push([...(await tx.unsafe<Row[]>(statement))])
          throw new Rollback()
        })
      } catch (error) {
        if (!(error instanceof Rollback)) throw error
      }
      return results
    },
  }
}
