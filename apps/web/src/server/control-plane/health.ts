import "server-only"
import { repositoriesRepo, settingsRepo, type Database } from "@shipyard/db"

export interface HealthReport {
  status: "ok" | "degraded"
  database: { ok: boolean; latencyMs: number | null }
  /** Whether this deployment processes jobs (production) or only serves the dashboard. */
  acting: boolean
  configured: boolean
  installed: boolean
  paused: boolean | null
  version: string | null
}

export interface HealthInput {
  db: Database | null
  acting: boolean
  configured: boolean
  factoryRepo: { owner: string; name: string } | null
  version: string | null
  now?: () => number
}

/**
 * What an uptime monitor needs: the database answers, and whether the factory is set up. Names
 * of missing settings stay in the logs, never in this public answer.
 */
export async function checkHealth(input: HealthInput): Promise<HealthReport> {
  const now = input.now ?? (() => performance.now())
  let database: HealthReport["database"] = { ok: false, latencyMs: null }
  let paused: boolean | null = null
  let installed = false
  if (input.db) {
    const started = now()
    try {
      paused = (await settingsRepo.get(input.db)).paused
      database = { ok: true, latencyMs: Math.round(now() - started) }
      if (input.factoryRepo) {
        installed = Boolean(
          await repositoriesRepo.findInstalled(
            input.db,
            input.factoryRepo.owner,
            input.factoryRepo.name,
          ),
        )
      }
    } catch {
      database = { ok: false, latencyMs: null }
    }
  }
  return {
    status: database.ok ? "ok" : "degraded",
    database,
    acting: input.acting,
    configured: input.configured,
    installed,
    paused,
    version: input.version,
  }
}
