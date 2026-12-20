import { describe, expect, it } from "vitest"
import { defaultConfig, parseFactoryConfig } from "./config"
import { autoMergeMaxRisk, DEFAULT_AUTO_MERGE_MAX_RISK, mergeVerdict } from "./merge-policy"

describe("merge policy", () => {
  it("lets low and medium risk merge, with or without the UI surface", () => {
    expect(mergeVerdict({ risk: "low", surfaces: [] }, "medium")).toEqual({ allowed: true })
    expect(mergeVerdict({ risk: "medium", surfaces: ["ui"] }, "medium")).toEqual({ allowed: true })
  })

  it("sends a high-risk change to a person", () => {
    expect(mergeVerdict({ risk: "high", surfaces: [] }, "medium")).toMatchObject({
      allowed: false,
      reason: "risk",
    })
  })

  it("sends every security change to a person, even at low risk and the loosest limit", () => {
    expect(mergeVerdict({ risk: "low", surfaces: ["security"] }, "high")).toMatchObject({
      allowed: false,
      reason: "security",
    })
  })

  it("reads the limit from config and defaults to medium", () => {
    expect(DEFAULT_AUTO_MERGE_MAX_RISK).toBe("medium")
    expect(autoMergeMaxRisk({})).toBe("medium")
    expect(autoMergeMaxRisk({ auto_merge: { max_risk: "low" } })).toBe("low")
    expect(autoMergeMaxRisk(defaultConfig)).toBe("medium")
  })

  it("accepts a config with or without auto_merge, and rejects an unknown risk", () => {
    const { auto_merge: _omitted, ...withoutAutoMerge } = defaultConfig
    expect(parseFactoryConfig(withoutAutoMerge).ok).toBe(true)
    expect(parseFactoryConfig({ ...defaultConfig, auto_merge: { max_risk: "low" } }).ok).toBe(true)
    expect(parseFactoryConfig({ ...defaultConfig, auto_merge: { max_risk: "none" } }).ok).toBe(
      false,
    )
  })
})
