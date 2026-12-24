import { describe, expect, it } from "vitest"
import { firstValue, nearWord, scoreEntry, searchEntries, type SearchEntry } from "../search"

const job = (number: number, title: string, keywords: string[] = []): SearchEntry => ({
  id: `job-${String(number)}`,
  group: "Jobs",
  title,
  hint: "Review",
  href: `/jobs/${String(number)}`,
  keywords,
  number,
})

const ENTRIES: SearchEntry[] = [
  job(908, "Add keyboard shortcuts", ["review", "low risk", "ui"]),
  job(905, "Better stats", ["needs info", "medium risk"]),
  job(904, "Show weekly focus stats", ["merged", "medium risk"]),
  job(901, "Add a reset button to the timer", ["merged", "low risk"]),
  {
    id: "page-board",
    group: "Pages",
    title: "Board",
    hint: "Every job, by stage",
    href: "/board",
    keywords: [],
  },
  {
    id: "stage-spec",
    group: "Stages",
    title: "Spec",
    hint: "The issue becomes a checkable spec",
    href: "/board?column=spec",
    keywords: ["stage"],
  },
  {
    id: "stage-needs",
    group: "Stages",
    title: "Needs human",
    hint: "Waiting on a decision",
    href: "/board?column=needs_human",
    keywords: ["stage"],
  },
  {
    id: "adr-004",
    group: "Docs",
    title: "ADR-004 Transactional outbox for every side effect",
    hint: "Decision record",
    href: "/docs/decisions/004",
    keywords: ["outbox"],
  },
]

const titles = (query: string) =>
  searchEntries(query, ENTRIES).flatMap((s) => s.entries.map((e) => `${s.group}:${e.title}`))

describe("searchEntries", () => {
  it("finds a job by its number, with or without #", () => {
    expect(titles("905")).toEqual(["Jobs:Better stats"])
    expect(titles("#905")).toEqual(["Jobs:Better stats"])
  })

  it("lists jobs whose number starts with the digits typed", () => {
    expect(titles("90")).toEqual([
      "Jobs:Add keyboard shortcuts",
      "Jobs:Better stats",
      "Jobs:Show weekly focus stats",
      "Jobs:Add a reset button to the timer",
    ])
  })

  it("matches words, never scattered letters", () => {
    expect(titles("stats")).toEqual(["Jobs:Better stats", "Jobs:Show weekly focus stats"])
    expect(titles("stats")).not.toContain("Stages:Spec")
  })

  it("puts an exact title before partial matches, and its group first", () => {
    expect(titles("board")[0]).toBe("Pages:Board")
    expect(titles("better stats")[0]).toBe("Jobs:Better stats")
  })

  it("matches on stage, risk and other keywords after titles", () => {
    expect(titles("medium risk")).toEqual(["Jobs:Better stats", "Jobs:Show weekly focus stats"])
    expect(titles("outbox")).toEqual(["Docs:ADR-004 Transactional outbox for every side effect"])
  })

  it("returns nothing for text that only matches letter by letter", () => {
    expect(titles("sxz")).toEqual([])
    expect(scoreEntry("", job(1, "Anything"))).toBe(0)
  })

  it("shows the recent jobs and every other entry when nothing is typed", () => {
    const sections = searchEntries("  ", ENTRIES)
    expect(sections.map((s) => s.group)).toEqual(["Jobs", "Pages", "Stages", "Docs"])
    expect(sections[0]?.entries).toHaveLength(4)
  })

  it("keeps substring matches for longer words inside titles", () => {
    expect(titles("eyboa")).toEqual(["Jobs:Add keyboard shortcuts"])
  })
})

describe("one typo", () => {
  it("forgives one slip in a longer word", () => {
    expect(nearWord("shortcts", "shortcuts")).toBe(true)
    expect(nearWord("keybaord", "keyboard")).toBe(true)
    expect(nearWord("buttin", "button")).toBe(true)
    expect(nearWord("timerr", "timer")).toBe(true)
  })

  it("keeps short words and real differences apart", () => {
    expect(nearWord("stats", "spec")).toBe(false)
    expect(nearWord("spec", "spek")).toBe(false)
    expect(nearWord("shortcts", "short")).toBe(false)
    expect(nearWord("keyboard", "weekly")).toBe(false)
  })

  it("finds a job through a typo, after every exact match", () => {
    expect(titles("keyboard shortcts")).toEqual(["Jobs:Add keyboard shortcuts"])
    expect(titles("stats")).not.toContain("Stages:Spec")
  })
})

describe("firstValue", () => {
  const entry = (id: string, disabled = false): SearchEntry => ({
    id,
    group: "Pages",
    title: id,
    hint: "",
    href: "/",
    keywords: [],
    ...(disabled ? { disabled: true } : {}),
  })

  it("is the first recent pick when recents are shown", () => {
    expect(firstValue([{ id: "job-908" }], [{ entries: [entry("page-overview")] }])).toBe(
      "recent-job-908",
    )
  })

  it("is the first result that can be picked, skipping disabled ones", () => {
    expect(
      firstValue([], [{ entries: [entry("page-source", true)] }, { entries: [entry("job-908")] }]),
    ).toBe("job-908")
  })

  it("is empty when nothing is listed", () => {
    expect(firstValue([], [])).toBe("")
  })
})
