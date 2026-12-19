import { afterEach, describe, expect, it, vi } from "vitest"
import { breadcrumbsFor, isActivePath, NAV_ITEMS, parseSourceUrl, RESOURCE_LINKS } from "../nav"

describe("isActivePath", () => {
  it("matches the overview only on the root", () => {
    expect(isActivePath("/", "/")).toBe(true)
    expect(isActivePath("/board", "/")).toBe(false)
  })

  it("matches a section and its children, not lookalike prefixes", () => {
    expect(isActivePath("/board", "/board")).toBe(true)
    expect(isActivePath("/replay/904-x", "/replay")).toBe(true)
    expect(isActivePath("/boardroom", "/board")).toBe(false)
  })
})

describe("breadcrumbsFor", () => {
  it("names top-level pages", () => {
    expect(breadcrumbsFor("/")).toEqual([{ label: "Overview" }])
    expect(breadcrumbsFor("/board")).toEqual([{ label: "Board" }])
    expect(breadcrumbsFor("/architecture")).toEqual([{ label: "Architecture" }])
    expect(breadcrumbsFor("/waiting")).toEqual([{ label: "Waiting on a person" }])
  })

  it("puts job pages under the board and keeps the slug readable", () => {
    expect(breadcrumbsFor("/jobs/908-add-keyboard-shortcuts")).toEqual([
      { label: "Board", href: "/board" },
      { label: "908-add-keyboard-shortcuts", mono: true },
    ])
    expect(breadcrumbsFor("/replay/a%20b")).toEqual([
      { label: "Replay", href: "/replay" },
      { label: "a b", mono: true },
    ])
  })

  it("falls back for unknown paths", () => {
    expect(breadcrumbsFor("/nope")).toEqual([{ label: "Not found" }])
  })
})

describe("docs breadcrumbs", () => {
  it("names the guide and the decision index", () => {
    expect(breadcrumbsFor("/docs/usage")).toEqual([{ label: "Usage guide" }])
    expect(breadcrumbsFor("/docs/decisions")).toEqual([{ label: "Decision records" }])
  })

  it("adds the record as a mono crumb", () => {
    expect(breadcrumbsFor("/docs/decisions/004-transactional-outbox")).toEqual([
      { label: "Decision records", href: "/docs/decisions" },
      { label: "004-transactional-outbox", mono: true },
    ])
  })

  it("rejects unknown doc sections", () => {
    expect(breadcrumbsFor("/docs")).toEqual([{ label: "Not found" }])
    expect(breadcrumbsFor("/docs/nope")).toEqual([{ label: "Not found" }])
  })
})

describe("source link", () => {
  it("accepts only the project's own repository", () => {
    expect(parseSourceUrl("https://github.com/JeremyCoto/shipyard")).toBe(
      "https://github.com/JeremyCoto/shipyard",
    )
    expect(parseSourceUrl(" https://github.com/JeremyCoto/shipyard/ ")).toBe(
      "https://github.com/JeremyCoto/shipyard",
    )
    expect(parseSourceUrl("https://github.com/someone/else")).toBeNull()
    expect(parseSourceUrl("http://github.com/JeremyCoto/shipyard")).toBeNull()
    expect(parseSourceUrl("")).toBeNull()
    expect(parseSourceUrl(undefined)).toBeNull()
  })
})

describe("navigation data", () => {
  it("has unique destinations", () => {
    const hrefs = [...NAV_ITEMS.map((i) => i.href), ...RESOURCE_LINKS.map((l) => l.href)]
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })

  it("keeps docs inside the app and never links to another repository", () => {
    for (const link of RESOURCE_LINKS) {
      if (link.kind === "source") {
        expect(link.href === null || link.href.startsWith("https://github.com/JeremyCoto/")).toBe(
          true,
        )
      } else {
        expect(link.href.startsWith("/docs/")).toBe(true)
      }
    }
  })
})

describe("SOURCE_URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it("loads with the variable set and exposes the repository link", async () => {
    vi.stubEnv("NEXT_PUBLIC_SOURCE_URL", "https://github.com/JeremyCoto/shipyard/")
    vi.resetModules()
    const nav = await import("../nav")
    expect(nav.SOURCE_URL).toBe("https://github.com/JeremyCoto/shipyard")
    expect(nav.RESOURCE_LINKS.find((link) => link.kind === "source")?.href).toBe(nav.SOURCE_URL)
  })

  it("stays disabled for any other repository", async () => {
    vi.stubEnv("NEXT_PUBLIC_SOURCE_URL", "https://github.com/someone/else")
    vi.resetModules()
    expect((await import("../nav")).SOURCE_URL).toBeNull()
  })
})
