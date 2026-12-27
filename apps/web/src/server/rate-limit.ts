import "server-only"
import { createHmac } from "node:crypto"
import { rateLimitsRepo } from "@shipyard/db"
import { getDb } from "./db"
import { canAct, env, type ServerEnv } from "./env"
import { logger } from "./logger"

/** Each public surface and how much one visitor may use it. */
export const RATE_LIMITS = {
  /** The command palette's index; one visit loads it once. */
  search: { limit: 60, windowSeconds: 60 },
  /** Starting GitHub sign-in. */
  signIn: { limit: 10, windowSeconds: 600 },
  /** Coming back from GitHub with a one-time code. */
  authCallback: { limit: 20, windowSeconds: 600 },
  /** Downloading a recorded job as JSON. */
  replayExport: { limit: 30, windowSeconds: 60 },
} as const

export type RateLimitName = keyof typeof RATE_LIMITS

/**
 * The visitor's address as Vercel reports it. Vercel overwrites x-forwarded-for with the real
 * client address, so a visitor cannot pick their own bucket. Locally it is usually missing.
 */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  if (forwarded) return forwarded
  const real = headers.get("x-real-ip")?.trim()
  return real === undefined || real === "" ? "unknown" : real
}

/**
 * The stored key: a keyed hash of the surface and the address, so the table never holds an IP
 * address and a leaked table cannot be reversed by trying every IPv4 address.
 */
export function rateLimitKey(name: RateLimitName, address: string, secret: string): string {
  const digest = createHmac("sha256", secret).update(`${name}\n${address}`).digest("base64url")
  return `${name}:${digest}`
}

const LOCAL_SECRET = "shipyard-local-rate-limit"
/** Longer than a healthy round trip; a hung database must not slow every request down. */
const CHECK_TIMEOUT_MS = 1500

/**
 * The HMAC key. Only a deployment that cannot act may use the public local key: in production a
 * known key would let anyone with a copy of the table recover the addresses.
 */
export function rateLimitSecret(
  source: Partial<Pick<ServerEnv, "INTERNAL_SWEEP_SECRET" | "VERCEL_ENV" | "SHIPYARD_ACT">>,
): string | null {
  if (source.INTERNAL_SWEEP_SECRET) return source.INTERNAL_SWEEP_SECRET
  const local = !canAct({ VERCEL_ENV: source.VERCEL_ENV, SHIPYARD_ACT: source.SHIPYARD_ACT ?? "0" })
  return local ? LOCAL_SECRET : null
}

function timeout(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`no answer within ${String(ms)} ms`))
    }, ms).unref()
  })
}

/**
 * Counts this request and says whether it may go on. If the database cannot answer, the request
 * goes on: a rate limit must never take the site down with it.
 */
export async function allowRequest(name: RateLimitName, headers: Headers): Promise<boolean> {
  const { limit, windowSeconds } = RATE_LIMITS[name]
  const secret = rateLimitSecret(env)
  if (secret === null) {
    logger.error({ limit: name }, "rate limit has no secret in production; allowing")
    return true
  }
  try {
    const key = rateLimitKey(name, clientAddress(headers), secret)
    const allowed = await Promise.race([
      rateLimitsRepo.hit(getDb(), key, limit, windowSeconds),
      timeout(CHECK_TIMEOUT_MS),
    ])
    if (!allowed) logger.warn({ limit: name }, "rate limit reached")
    return allowed
  } catch (error) {
    logger.error(
      { limit: name, err: error instanceof Error ? error.message : String(error) },
      "rate limit check failed; allowing",
    )
    return true
  }
}
