import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { ADR_INDEX } from "../adr-index.generated"
import { parseAdr, parseGuide, renderDocsModules } from "../docs-source"
import { ADR_BODY, GUIDE } from "../docs.generated"

const docs = fileURLToPath(new URL("../../../../../docs/", import.meta.url))
const generated = {
  index: fileURLToPath(new URL("../adr-index.generated.ts", import.meta.url)),
  content: fileURLToPath(new URL("../docs.generated.ts", import.meta.url)),
}

const ADR = [
  "# ADR-004: Transactional outbox",
  "",
  "- Status: accepted",
  "- Date: 2026-12-10",
  "",
  "## Context and problem statement",
  "",
  "A transition and its effects must not drift apart. More text here.",
  "",
  "## Decision",
  "",
  "Write effects as `outbox` rows.",
].join("\n")

describe("parseAdr", () => {
  it("reads the title, the metadata and a one-sentence summary", () => {
    const adr = parseAdr("004-transactional-outbox.md", ADR)
    expect(adr).toMatchObject({
      slug: "004-transactional-outbox",
      number: "004",
      title: "Transactional outbox",
      status: "accepted",
      date: "2026-12-10",
      summary: "A transition and its effects must not drift apart.",
    })
    expect(adr.body.startsWith("## Context and problem statement")).toBe(true)
  })

  it("rejects files that break the format", () => {
    expect(() => parseAdr("outbox.md", ADR)).toThrow(/NNN-kebab-title/)
    expect(() => parseAdr("005-outbox.md", ADR)).toThrow(/ADR-005/)
    expect(() => parseAdr("004-outbox.md", "no title")).toThrow(/first line/)
    expect(() => parseAdr("004-outbox.md", ADR.replace("- Date: 2026-12-10\n", ""))).toThrow(/Date/)
    expect(() =>
      parseAdr("004-outbox.md", ADR.replace("## Context and problem statement", "## Why")),
    ).toThrow(/context/)
  })

  it("keeps a context paragraph without a full stop whole", () => {
    const adr = parseAdr("004-outbox.md", ADR.replace(". More text here.", ""))
    expect(adr.summary).toBe("A transition and its effects must not drift apart")
  })
})

describe("parseGuide", () => {
  it("splits the title from the body", () => {
    expect(parseGuide("GUIDE.md", "# Using it\r\n\r\nHello")).toEqual({
      title: "Using it",
      toc: [],
      body: "Hello",
    })
  })

  it("lifts the contents list and the rule after it out of the body", () => {
    const source = [
      "# Using it",
      "",
      "Intro.",
      "",
      "- [1. Start](#1-start)",
      "- [2. Run it](#2-run-it)",
      "",
      "---",
      "",
      "## 1. Start",
      "",
      "- [a link](#1-start) in a later list stays",
    ].join("\n")
    expect(parseGuide("GUIDE.md", source)).toEqual({
      title: "Using it",
      toc: [
        { label: "1. Start", anchor: "1-start" },
        { label: "2. Run it", anchor: "2-run-it" },
      ],
      body: "Intro.\n\n## 1. Start\n\n- [a link](#1-start) in a later list stays",
    })
  })

  it("lists every numbered section of the real guide", () => {
    expect(GUIDE.toc.map((entry) => entry.label)).toEqual(
      GUIDE.body
        .split("\n")
        .filter((line) => line.startsWith("## "))
        .map((line) => line.slice(3)),
    )
  })
})

describe("generated docs modules", () => {
  it("are up to date with docs/GUIDE.md and docs/adr", () => {
    const adrs = readdirSync(`${docs}adr`)
      .filter((name) => /^\d{3}-.+\.md$/.test(name))
      .map((name) => ({ name, source: readFileSync(`${docs}adr/${name}`, "utf8") }))
    const guide = { name: "GUIDE.md", source: readFileSync(`${docs}GUIDE.md`, "utf8") }
    const expected = renderDocsModules(guide, adrs)
    expect(readFileSync(generated.index, "utf8")).toBe(expected.index)
    expect(readFileSync(generated.content, "utf8")).toBe(expected.content)
  })

  it("hold every decision record in order, with a body for each", () => {
    expect(ADR_INDEX.map((a) => a.number)).toEqual(
      Array.from({ length: ADR_INDEX.length }, (_, i) => String(i + 1).padStart(3, "0")),
    )
    expect(Object.keys(ADR_BODY)).toEqual(ADR_INDEX.map((a) => a.slug))
    expect(GUIDE.title.length).toBeGreaterThan(0)
  })
})
