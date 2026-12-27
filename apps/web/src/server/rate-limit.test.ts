import { describe, expect, it } from "vitest"
import { clientAddress, RATE_LIMITS, rateLimitKey, rateLimitSecret } from "./rate-limit"

describe("clientAddress", () => {
  it("takes the first address Vercel forwards", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })
    expect(clientAddress(headers)).toBe("203.0.113.7")
  })

  it("falls back to x-real-ip, then to a shared bucket", () => {
    expect(clientAddress(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2")
    expect(clientAddress(new Headers())).toBe("unknown")
  })
})

describe("rateLimitKey", () => {
  it("never contains the address and differs per surface and per secret", () => {
    const key = rateLimitKey("search", "203.0.113.7", "secret-a")
    expect(key).toMatch(/^search:[\w-]{43}$/)
    expect(key).not.toContain("203.0.113.7")
    expect(rateLimitKey("signIn", "203.0.113.7", "secret-a")).not.toBe(
      key.replace("search", "signIn"),
    )
    expect(rateLimitKey("search", "203.0.113.7", "secret-b")).not.toBe(key)
    expect(rateLimitKey("search", "203.0.113.7", "secret-a")).toBe(key)
  })
})

describe("RATE_LIMITS", () => {
  it("leaves room for normal use", () => {
    for (const { limit, windowSeconds } of Object.values(RATE_LIMITS)) {
      expect(limit).toBeGreaterThanOrEqual(10)
      expect(windowSeconds).toBeGreaterThanOrEqual(60)
    }
  })
})

describe("rateLimitSecret", () => {
  it("uses the deployment's own secret when there is one", () => {
    expect(
      rateLimitSecret({ INTERNAL_SWEEP_SECRET: "s".repeat(32), VERCEL_ENV: "production" }),
    ).toBe("s".repeat(32))
  })

  it("has a local fallback only where the factory cannot act", () => {
    expect(rateLimitSecret({ VERCEL_ENV: "development", SHIPYARD_ACT: "0" })).toBe(
      "shipyard-local-rate-limit",
    )
  })

  it("refuses a public key in production, so stored keys stay irreversible", () => {
    expect(rateLimitSecret({ VERCEL_ENV: "production", SHIPYARD_ACT: "0" })).toBeNull()
    expect(rateLimitSecret({ SHIPYARD_ACT: "1" })).toBeNull()
  })
})
