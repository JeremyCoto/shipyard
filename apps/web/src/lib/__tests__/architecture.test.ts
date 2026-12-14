import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { ACTORS, ADRS, BOXES, BUILD_SEQUENCE, PLANES } from "../architecture"

const ADR_DIR = fileURLToPath(new URL("../../../../../docs/adr/", import.meta.url))

describe("architecture content", () => {
  it("lists every ADR in docs/adr with its real title", () => {
    const files = readdirSync(ADR_DIR)
      .filter((f) => /^\d{3}-.+\.md$/.test(f))
      .sort()
    expect(ADRS.map((a) => a.file)).toEqual(files)
    for (const adr of ADRS) {
      const heading = readFileSync(`${ADR_DIR}${adr.file}`, "utf8").split("\n")[0]
      expect(heading).toBe(`# ADR-${adr.number}: ${adr.title}`)
    }
  })

  it("links boxes to existing ADRs and planes, and steps to known actors", () => {
    const numbers = new Set(ADRS.map((a) => a.number))
    const planes = new Set(PLANES.map((p) => p.id))
    for (const box of BOXES) {
      expect(planes.has(box.plane)).toBe(true)
      if (box.adr) expect(numbers.has(box.adr)).toBe(true)
    }
    expect(new Set(BOXES.map((b) => b.id)).size).toBe(BOXES.length)
    const actors = new Set(ACTORS.map((a) => a.id))
    for (const step of BUILD_SEQUENCE) {
      expect(actors.has(step.from) && actors.has(step.to)).toBe(true)
    }
  })
})
