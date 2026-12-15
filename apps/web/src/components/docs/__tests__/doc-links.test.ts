import { describe, expect, it } from "vitest"
import { resolveDocLink } from "../doc-links"

describe("resolveDocLink", () => {
  it("maps decision records to their pages", () => {
    expect(resolveDocLink("004-transactional-outbox.md")).toEqual({
      kind: "internal",
      href: "/docs/decisions/004-transactional-outbox",
    })
    expect(resolveDocLink("adr/010-risk-based-model-routing.md")).toEqual({
      kind: "internal",
      href: "/docs/decisions/010-risk-based-model-routing",
    })
    expect(resolveDocLink("adr/")).toEqual({ kind: "internal", href: "/docs/decisions" })
  })

  it("maps the architecture doc and the guide to their pages", () => {
    expect(resolveDocLink("ARCHITECTURE.md")).toEqual({ kind: "internal", href: "/architecture" })
    expect(resolveDocLink("../GUIDE.md")).toEqual({ kind: "internal", href: "/docs/usage" })
  })

  it("keeps anchors and secure external links", () => {
    expect(resolveDocLink("#5-the-database")).toEqual({ kind: "anchor", href: "#5-the-database" })
    expect(resolveDocLink("https://adr.github.io/madr/")).toEqual({
      kind: "external",
      href: "https://adr.github.io/madr/",
    })
  })

  it("turns other repository files into paths from the repository root", () => {
    expect(resolveDocLink("../supabase/seed.sql")).toEqual({
      kind: "source",
      path: "supabase/seed.sql",
    })
    expect(resolveDocLink("reports/")).toEqual({ kind: "source", path: "docs/reports" })
    expect(resolveDocLink("../../SECURITY.md", "docs/adr")).toEqual({
      kind: "source",
      path: "SECURITY.md",
    })
  })

  it("renders unsafe links and paths outside the repository as text", () => {
    expect(resolveDocLink("../../../etc/passwd")).toEqual({ kind: "text" })
    expect(resolveDocLink("http://example.com")).toEqual({ kind: "text" })
    expect(resolveDocLink("javascript:alert(1)")).toEqual({ kind: "text" })
    expect(resolveDocLink(undefined)).toEqual({ kind: "text" })
  })
})
