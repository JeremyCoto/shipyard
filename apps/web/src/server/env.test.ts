import { describe, expect, it } from "vitest"
import { canAct, factoryEnv, parseServerEnv } from "./env"

const VALID = {
  DATABASE_URL: "postgresql://postgres.ref:pw@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
}

describe("parseServerEnv", () => {
  it("applies defaults", () => {
    const env = parseServerEnv(VALID)
    expect(env.LOG_LEVEL).toBe("info")
    expect(env.NODE_ENV).toBe("development")
    expect(env.SHIPYARD_DESIGN_PAGE).toBe("0")
    expect(env.DATABASE_POOL_MAX).toBe(3)
  })

  it("rejects an invalid value with the offending key", () => {
    expect(() => parseServerEnv({ ...VALID, LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/)
  })

  it("requires the database and Supabase settings at runtime", () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL.*NEXT_PUBLIC_SUPABASE_URL/)
    expect(() => parseServerEnv({ ...VALID, DATABASE_URL: "https://x" })).toThrow(/postgres:\/\//)
    expect(() => parseServerEnv({ ...VALID, DATABASE_POOL_MAX: "0" })).toThrow(/DATABASE_POOL_MAX/)
    expect(parseServerEnv({ ...VALID, DATABASE_POOL_MAX: "1" }).DATABASE_POOL_MAX).toBe(1)
    expect(() =>
      parseServerEnv({ ...VALID, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "eyJ-legacy" }),
    ).toThrow(/PUBLISHABLE_KEY/)
  })

  it("lets credential-less builds through only when asked", () => {
    expect(parseServerEnv({ SKIP_ENV_VALIDATION: "1" }).DATABASE_URL).toBeUndefined()
  })
})

const FACTORY = {
  GITHUB_APP_ID: "123456",
  GITHUB_APP_PRIVATE_KEY: "-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----",
  GITHUB_WEBHOOK_SECRET: "w".repeat(32),
  FACTORY_REPO_OWNER: "JeremyCoto",
  FACTORY_REPO_NAME: "shipyard-playground",
  INTERNAL_SWEEP_SECRET: "s".repeat(40),
  GITHUB_APP_SLUG: "shipyard-factory-jc",
}

describe("canAct", () => {
  it("acts only in production, or when a local run opts in", () => {
    expect(canAct(parseServerEnv({ ...VALID, VERCEL_ENV: "production" }))).toBe(true)
    expect(canAct(parseServerEnv({ ...VALID, VERCEL_ENV: "preview" }))).toBe(false)
    expect(canAct(parseServerEnv({ ...VALID, VERCEL_ENV: "development" }))).toBe(false)
    expect(canAct(parseServerEnv(VALID))).toBe(false)
    expect(canAct(parseServerEnv({ ...VALID, SHIPYARD_ACT: "1" }))).toBe(true)
  })
})

describe("factoryEnv", () => {
  it("names every missing control-plane setting", () => {
    const result = factoryEnv(parseServerEnv(VALID))
    expect(result).toEqual({
      ok: false,
      missing: [
        "GITHUB_APP_ID",
        "GITHUB_APP_SLUG",
        "GITHUB_APP_PRIVATE_KEY",
        "GITHUB_WEBHOOK_SECRET",
        "FACTORY_REPO_OWNER",
        "FACTORY_REPO_NAME",
        "INTERNAL_SWEEP_SECRET",
      ],
    })
  })

  it("builds the settings with their defaults once everything is set", () => {
    const result = factoryEnv(parseServerEnv({ ...VALID, ...FACTORY }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value).toMatchObject({
      appId: 123456,
      owner: "JeremyCoto",
      repo: "shipyard-playground",
      workflow: "factory.yml",
      apiUrl: "https://api.github.com",
      oidc: {
        audience: "shipyard",
        issuer: "https://token.actions.githubusercontent.com",
        jwksUrl: "https://token.actions.githubusercontent.com/.well-known/jwks",
      },
    })
  })

  it("rejects settings that cannot be right", () => {
    expect(() => parseServerEnv({ ...VALID, ...FACTORY, GITHUB_WEBHOOK_SECRET: "short" })).toThrow(
      /GITHUB_WEBHOOK_SECRET/,
    )
    expect(() => parseServerEnv({ ...VALID, ...FACTORY, INTERNAL_SWEEP_SECRET: "short" })).toThrow(
      /INTERNAL_SWEEP_SECRET/,
    )
    expect(() => parseServerEnv({ ...VALID, ...FACTORY, GITHUB_APP_PRIVATE_KEY: "nope" })).toThrow(
      /GITHUB_APP_PRIVATE_KEY/,
    )
    expect(() => parseServerEnv({ ...VALID, ...FACTORY, FACTORY_WORKFLOW: "../x.sh" })).toThrow(
      /FACTORY_WORKFLOW/,
    )
  })
})
