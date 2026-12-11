import { describe, expect, it } from "vitest"
import { parseServerEnv } from "./env"

describe("parseServerEnv", () => {
  it("applies defaults", () => {
    const env = parseServerEnv({})
    expect(env.LOG_LEVEL).toBe("info")
    expect(env.NODE_ENV).toBe("development")
  })

  it("rejects an invalid value with the offending key", () => {
    expect(() => parseServerEnv({ LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/)
  })
})
