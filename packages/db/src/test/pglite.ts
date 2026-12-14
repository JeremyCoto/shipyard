// In-process Postgres (PGlite) with a Supabase stand-in and every migration applied.
// Lets DB tests, RLS tests and introspection run without Docker or a cloud project.
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import type { Database } from "../client"
import * as schema from "../schema"
import { bootstrapSql, loadMigrations, type PrivilegeMode } from "./migrations"

export interface TestDatabase {
  readonly pg: PGlite
  readonly db: Database
  close(): Promise<void>
}

interface Options {
  dataDir?: string
  /** Defaults to the mode the real project reports. */
  privileges?: PrivilegeMode
}

/** Applies all migrations to a fresh PGlite instance (in memory, or at `dataDir`). */
export async function createTestDatabase({
  dataDir,
  privileges = "permissive",
}: Options = {}): Promise<TestDatabase> {
  const pg = dataDir === undefined ? new PGlite() : new PGlite(dataDir)
  const steps = [{ name: "supabase-bootstrap", sql: bootstrapSql(privileges) }, ...loadMigrations()]
  for (const { name, sql } of steps) {
    try {
      await pg.exec(sql)
    } catch (error) {
      await pg.close()
      throw new Error(
        `migration ${name} failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
  const db = drizzle(pg, { schema }) as unknown as Database
  return { pg, db, close: () => pg.close() }
}
