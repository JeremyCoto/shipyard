import { describe, expect, it } from "vitest"
import { defaultConfig, parseFactoryConfig } from "./config"
import { estimateCostUsd } from "./cost"
import { err, ok } from "./result"
import { PUSH_ENVIRONMENT } from "./push"
import { formatSurfaces, isRiskLevel, parseSurfaces, RISK_LEVELS } from "./risk"
import { AGENT_ROLES, isAgentRole, reviewerRole } from "./roles"
import { route, routedKinds } from "./routing"
import { jobBranch, jobSlug } from "./slug"

describe("result", () => {
  it("wraps values and errors", () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 })
    expect(err("x")).toEqual({ ok: false, error: "x" })
  })
})

describe("risk", () => {
  it.each([
    ["none", []],
    ["ui", ["ui"]],
    ["security", ["security"]],
    ["ui, security", ["ui", "security"]],
    ["Security,UI", ["ui", "security"]],
  ])("parses %s", (raw, expected) => {
    expect(parseSurfaces(raw)).toEqual(expected)
  })

  it.each(["", "db", "ui, ui", "ui; security"])("rejects %j", (raw) => {
    expect(parseSurfaces(raw)).toBeNull()
  })

  it("formats surfaces canonically", () => {
    expect(formatSurfaces([])).toBe("none")
    expect(formatSurfaces(["security", "ui"])).toBe("ui, security")
  })

  it("guards risk levels", () => {
    expect(RISK_LEVELS.every(isRiskLevel)).toBe(true)
    expect(isRiskLevel("critical")).toBe(false)
  })
})

describe("roles", () => {
  it("maps reviewer kinds and guards roles", () => {
    expect(reviewerRole("ux")).toBe("reviewer_ux")
    expect(AGENT_ROLES.every(isAgentRole)).toBe(true)
    expect(isAgentRole("deployer")).toBe(false)
  })
})

describe("route", () => {
  const H = "claude-haiku-5-5"
  const S = "claude-sonnet-5-5"
  const O = "claude-opus-5-5"
  const cases = [
    ["low", [], { code: H }],
    ["medium", [], { code: S }],
    ["high", [], { code: S }],
    ["low", ["ui"], { code: H, ux: S, ui: H }],
    ["medium", ["ui"], { code: S, ux: S, ui: H }],
    ["high", ["ui"], { code: S, ux: S, ui: H }],
    ["low", ["security"], { code: H, security: O }],
    ["medium", ["security"], { code: S, security: O }],
    ["high", ["security"], { code: S, security: O }],
    ["low", ["ui", "security"], { code: H, security: O, ux: S, ui: H }],
    ["medium", ["ui", "security"], { code: S, security: O, ux: S, ui: H }],
    ["high", ["ui", "security"], { code: S, security: O, ux: S, ui: H }],
  ] as const

  it.each(cases)("%s + %j", (risk, surfaces, expected) => {
    expect(route(risk, surfaces, defaultConfig).reviewers).toEqual(expected)
  })

  it("orders kinds canonically and lets surfaces override a shared kind", () => {
    const config = { ...defaultConfig, surface_reviewers: { ui: { code: O, ui: H }, security: {} } }
    const routing = route("low", ["ui"], config)
    expect(routing.reviewers.code).toBe(O)
    expect(routedKinds(routing)).toEqual(["code", "ui"])
    expect(Object.keys(route("high", ["ui", "security"], defaultConfig).reviewers)).toEqual([
      "code",
      "security",
      "ux",
      "ui",
    ])
  })
})

describe("config", () => {
  it("accepts the default config", () => {
    expect(parseFactoryConfig(defaultConfig)).toEqual({ ok: true, value: defaultConfig })
  })

  it("reports every problem with its path", () => {
    const result = parseFactoryConfig({ ...defaultConfig, concurrency: 0, extra: true })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_config")
      expect(result.error.issues.some((i) => i.startsWith("concurrency"))).toBe(true)
      expect(result.error.message).toMatch(/^factory\/config\.json: /)
    }
  })

  it("requires a price for every referenced model", () => {
    const result = parseFactoryConfig({
      ...defaultConfig,
      models: { ...defaultConfig.models, builder: "claude-fable-5-2" },
      routing: { ...defaultConfig.routing, low: { code: "claude-mythos-5-2" } },
      surface_reviewers: {
        ...defaultConfig.surface_reviewers,
        security: { security: "claude-x-1" },
      },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.issues).toEqual([
        "prices_usd_per_mtok: no price for claude-fable-5-2 (used by models.builder)",
        "prices_usd_per_mtok: no price for claude-mythos-5-2 (used by routing.low.code)",
        "prices_usd_per_mtok: no price for claude-x-1 (used by surface_reviewers.security.security)",
      ])
    }
  })

  it("rejects a non-object and labels root issues", () => {
    const result = parseFactoryConfig(null)
    expect(!result.ok && result.error.issues[0]).toMatch(/^\(root\): /)
  })

  it("rejects malformed model IDs", () => {
    const result = parseFactoryConfig({
      ...defaultConfig,
      models: { ...defaultConfig.models, intake: "gpt-5" },
    })
    expect(!result.ok && result.error.issues[0]).toMatch(
      /models\.intake: expected a Claude model ID/,
    )
  })
})

describe("cost", () => {
  it("prices every token class and rounds to micro-dollars", () => {
    const price = defaultConfig.prices_usd_per_mtok["claude-opus-5-5"]
    if (!price) throw new Error("missing price")
    const usage = {
      inputTokens: 50_000,
      outputTokens: 15_000,
      cacheReadTokens: 40_000,
      cacheWriteTokens: 1_000,
    }
    // 0.2 + 0.3 + 0.008 + 0.005
    expect(estimateCostUsd(usage, price)).toBe(0.513)
    expect(
      estimateCostUsd(
        { inputTokens: 1, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
        price,
      ),
    ).toBe(0.000004)
  })
})

describe("slug", () => {
  it.each([
    [12, "Add a dark/light theme toggle", "012-add-a-dark-light"],
    [7, "  Café — résumé!! ", "007-cafe-resume"],
    [1234, "Export tasks as CSV", "1234-export-tasks-as-csv"],
    [3, "!!!", "003"],
    [
      5,
      "supercalifragilisticexpialidocious and another word",
      "005-supercalifragilisticexpialidocious-and",
    ],
    [9, "a".repeat(60), `009-${"a".repeat(44)}`],
  ])("jobSlug(%i, %j) = %s", (n, title, expected) => {
    const slug = jobSlug(n, title)
    expect(slug).toBe(expected)
    expect(slug.length).toBeLessThanOrEqual(48)
    expect(slug).not.toMatch(/-$/)
  })

  it("builds the factory branch", () => {
    expect(jobBranch("012-dark-mode")).toBe("factory/012-dark-mode")
  })
})

describe("push environment", () => {
  // The kit's workflow and the target repository's GitHub environment use this exact name.
  it("is the name the factory kit's push job runs under", () => {
    expect(PUSH_ENVIRONMENT).toBe("shipyard-push")
  })
})
