import { requestIdOf, apiOk } from "@/server/control-plane/api"
import { checkHealth } from "@/server/control-plane/health"
import { getDb } from "@/server/db"
import { canAct, env, factoryEnv } from "@/server/env"
import { logger } from "@/server/logger"

/** GET /api/health — 200 when the database answers, 503 otherwise. */
export async function GET(request: Request) {
  const requestId = requestIdOf(request)
  const factory = factoryEnv()
  let db = null
  try {
    db = getDb()
  } catch (error) {
    logger.error(
      { requestId, err: error instanceof Error ? error.message : String(error) },
      "health: no database",
    )
  }
  const report = await checkHealth({
    db,
    acting: canAct(),
    configured: factory.ok,
    factoryRepo: factory.ok ? { owner: factory.value.owner, name: factory.value.repo } : null,
    version: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  })
  if (report.status !== "ok") logger.warn({ requestId, ...report }, "health check degraded")
  return apiOk(report, requestId, report.status === "ok" ? 200 : 503)
}
