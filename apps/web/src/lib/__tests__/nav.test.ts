import { describe, expect, it } from "vitest"
import { breadcrumbsFor, isActivePath, NAV_ITEMS, RESOURCE_LINKS } from "../nav"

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

describe("navigation data", () => {
  it("has unique destinations", () => {
    const hrefs = [...NAV_ITEMS.map((i) => i.href), ...RESOURCE_LINKS.map((l) => l.href)]
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })
})
