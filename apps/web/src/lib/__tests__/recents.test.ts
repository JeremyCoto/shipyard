import { describe, expect, it } from "vitest"
import { parseRecents, RECENT_LIMIT, rememberPick } from "../recents"
import type { SearchEntry } from "../search"

const entry = (id: string, extra: Partial<SearchEntry> = {}): SearchEntry => ({
  id,
  group: "Jobs",
  title: `Title ${id}`,
  hint: "",
  href: `/jobs/${id}`,
  keywords: [],
  ...extra,
})

describe("rememberPick", () => {
  it("puts the newest pick first and keeps each one once", () => {
    const once = rememberPick([], entry("a", { number: 1 }))
    const twice = rememberPick(once, entry("b"))
    expect(rememberPick(twice, entry("a", { number: 1 })).map((p) => p.id)).toEqual(["a", "b"])
    expect(once[0]).toEqual({ id: "a", title: "Title a", href: "/jobs/a", number: 1 })
  })

  it("remembers at most a few", () => {
    let list = rememberPick([], entry("0"))
    for (let i = 1; i < 10; i++) list = rememberPick(list, entry(String(i)))
    expect(list).toHaveLength(RECENT_LIMIT)
    expect(list[0]?.id).toBe("9")
  })

  it("does not keep actions or entries that cannot open", () => {
    expect(rememberPick([], entry("x", { action: "copy-link", href: "" }))).toEqual([])
    expect(rememberPick([], entry("y", { disabled: true }))).toEqual([])
  })
})

describe("parseRecents", () => {
  it("reads what was stored", () => {
    const stored = JSON.stringify([{ id: "a", title: "A", href: "/board" }])
    expect(parseRecents(stored)).toEqual([{ id: "a", title: "A", href: "/board" }])
  })

  it("drops anything malformed or pointing off the site", () => {
    expect(parseRecents(null)).toEqual([])
    expect(parseRecents("not json")).toEqual([])
    expect(parseRecents(JSON.stringify({ id: "a" }))).toEqual([])
    expect(
      parseRecents(
        JSON.stringify([
          { id: "a", title: "A", href: "https://evil.example" },
          { id: "e", title: "E", href: "//evil.example" },
          { id: "b", title: 2, href: "/x" },
          { id: "c", title: "C", href: "/c", number: "1" },
          { id: "d", title: "D", href: "/d" },
        ]),
      ),
    ).toEqual([{ id: "d", title: "D", href: "/d" }])
  })
})
