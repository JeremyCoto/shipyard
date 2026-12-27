import "server-only"
import { timingSafeEqual } from "node:crypto"
import type { NextResponse } from "next/server"
import type { ExecutorDeps } from "../factory/executor"
import type { ProcessLog } from "../factory/processor"
import { apiError, apiOk } from "./api"
import { sweep } from "./sweep"

export const SWEEP_SECRET_HEADER = "x-shipyard-sweep-secret"

/** Constant-time comparison; a different length is a mismatch without leaking where. */
export function secretMatches(expected: string, given: string | null): boolean {
  if (given === null) return false
  const a = Buffer.from(expected)
  const b = Buffer.from(given)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** POST /api/internal/sweep, called every minute by pg_cron with a secret from Supabase Vault. */
export async function sweepEndpoint(
  request: Request,
  deps: {
    secret: string
    executor: () => Promise<ExecutorDeps>
    log: ProcessLog & { info(o: object, m: string): void }
  },
  requestId: string,
): Promise<NextResponse> {
  if (!secretMatches(deps.secret, request.headers.get(SWEEP_SECRET_HEADER))) {
    return apiError(401, "invalid_secret", "Sweep secret does not match", requestId)
  }
  const report = await sweep(await deps.executor(), deps.log)
  deps.log.info({ requestId, ...report }, "sweep finished")
  return apiOk(report, requestId)
}
