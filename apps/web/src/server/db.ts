import "server-only"
import { createDatabase, type Database, type DatabaseHandle } from "@shipyard/db"
import { env, requireDatabaseUrl } from "./env"

// One small pool per server instance; reused across hot reloads in development.
const globalForDb = globalThis as unknown as { shipyardDb?: DatabaseHandle }

export function getDb(): Database {
  globalForDb.shipyardDb ??= createDatabase(requireDatabaseUrl(), { max: env.DATABASE_POOL_MAX })
  return globalForDb.shipyardDb.db
}
