import { describe, expect, it } from "vitest"
import { parseServerEnv } from "./env"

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
