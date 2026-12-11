import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core"
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "./schema"

export type Schema = typeof schema

/** A Drizzle database or transaction over the Shipyard schema, independent of the driver. */
export type Database = PgDatabase<PgQueryResultHKT, Schema>

export interface DatabaseHandle {
  readonly db: Database
  close(): Promise<void>
}

export interface DatabaseOptions {
  /** Pool size per serverless instance. Keep small: the Supabase pooler multiplexes. */
  readonly max?: number
}

/**
 * Connects through the Supabase pooler in transaction mode. Prepared statements are disabled
 * because transaction-mode pooling does not support them (ADR-009).
 */
export function createDatabase(url: string, options: DatabaseOptions = {}): DatabaseHandle {
  const client = postgres(url, {
    prepare: false,
    max: options.max ?? 3,
    idle_timeout: 20,
    connect_timeout: 10,
  })
  const db: Database = drizzle(client, { schema })
  return { db, close: () => client.end({ timeout: 5 }) }
}
