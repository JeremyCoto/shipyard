import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { AA_TEXT, AA_UI, contrastRatio, luminance } from "../contrast"
import { PALETTE } from "../palette"
import { STATE_TOKENS, SURFACES, TEXT_TOKENS, UI_TOKENS } from "../tokens"

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8")
const root = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ""
const tokens = new Map(
  [...root.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1] ?? "", m[2] ?? ""]),
)

const color = (name: string): string => {
  const value = tokens.get(name)
  if (!value) throw new Error(`token --${name} missing from globals.css`)
  return value
}

describe("contrast math", () => {
  it("matches the WCAG reference values", () => {
    expect(luminance("#ffffff")).toBeCloseTo(1, 5)
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5)
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2)
    expect(() => luminance("blue")).toThrow(/#rrggbb/)
  })
})

describe("Graphite tokens meet WCAG 2.2 AA", () => {
  const cases = SURFACES.flatMap((surface) => [
    ...[...TEXT_TOKENS, ...STATE_TOKENS].map((fg) => ({ fg, surface, min: AA_TEXT })),
    ...UI_TOKENS.map((fg) => ({ fg, surface, min: AA_UI })),
  ])

  it.each(cases)("$fg on $surface ≥ $min:1", ({ fg, surface, min }) => {
    expect(contrastRatio(color(fg), color(surface))).toBeGreaterThanOrEqual(min)
  })

  it("keeps button text readable on the accent fill", () => {
    expect(contrastRatio(color("bg"), color("accent"))).toBeGreaterThanOrEqual(AA_TEXT)
  })
})

describe("PALETTE mirrors globals.css", () => {
  it.each(Object.entries(PALETTE))("--%s is %s in both places", (name, hex) => {
    expect(color(name)).toBe(hex)
  })
})
