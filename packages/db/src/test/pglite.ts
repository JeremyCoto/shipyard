// In-process Postgres (PGlite) with the Supabase bootstrap and every migration applied.
// Lets DB tests, RLS tests and introspection run without Docker or a cloud project.
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import type { Database } from "../client"
import * as schema from "../schema"
import { loadMigrationSql } from "./migrations"

export interface TestDatabase {
  readonly pg: PGlite
  readonly db: Database
  close(): Promise<void>
}

/** Applies all migrations to a fresh PGlite instance (in memory, or at `dataDir`). */
export async function createTestDatabase(dataDir?: string): Promise<TestDatabase> {
  const pg = dataDir === undefined ? new PGlite() : new PGlite(dataDir)
  for (const { name, sql } of loadMigrationSql()) {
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
