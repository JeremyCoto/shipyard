import "server-only"
import { createHmac } from "node:crypto"
import { rateLimitsRepo } from "@shipyard/db"
import { getDb } from "./db"
import { env } from "./env"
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

/**
 * Counts this request and says whether it may go on. If the database cannot answer, the request
 * goes on: a rate limit must never take the site down with it.
 */
export async function allowRequest(name: RateLimitName, headers: Headers): Promise<boolean> {
  const { limit, windowSeconds } = RATE_LIMITS[name]
  const secret = env.INTERNAL_SWEEP_SECRET ?? "shipyard-local-rate-limit"
  try {
    const key = rateLimitKey(name, clientAddress(headers), secret)
    const allowed = await rateLimitsRepo.hit(getDb(), key, limit, windowSeconds)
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
