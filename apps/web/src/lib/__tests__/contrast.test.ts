import { readdirSync, readFileSync } from "node:fs"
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

  it("keeps button text readable on the primary fill", () => {
    expect(contrastRatio(color("raised"), color("primary-fill"))).toBeGreaterThanOrEqual(AA_TEXT)
  })
})

describe("PALETTE mirrors globals.css", () => {
  it.each(Object.entries(PALETTE))("--%s is %s in both places", (name, hex) => {
    expect(color(name)).toBe(hex)
  })
})

/** Paints `fg` at `alpha` over `bg`, the way a `bg-<tone>/<n>` tint renders. */
function tint(fg: string, bg: string, alpha: number): string {
  const parts = [1, 3, 5].map((i) => {
    const f = Number.parseInt(fg.slice(i, i + 2), 16)
    const b = Number.parseInt(bg.slice(i, i + 2), 16)
    return Math.round(alpha * f + (1 - alpha) * b)
      .toString(16)
      .padStart(2, "0")
  })
  return `#${parts.join("")}`
}

describe("tinted badges stay readable on every surface", () => {
  // Any class list that colors text with a tone and tints its background with the same tone.
  const files = readdirSync(new URL("../../", import.meta.url), {
    recursive: true,
    encoding: "utf8",
  }).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes("__tests__"))
  const pairs = new Map<string, { tone: string; alpha: number }>()
  for (const file of files) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")
    for (const line of source.split("\n")) {
      for (const m of line.matchAll(/\bbg-(live|active|success|warning|danger|merged)\/(\d+)\b/g)) {
        const tone = m[1] ?? ""
        if (!new RegExp(`\\btext-${tone}\\b`).test(line)) continue
        pairs.set(`${tone}/${m[2] ?? ""}`, { tone, alpha: Number(m[2]) / 100 })
      }
    }
  }

  it("finds the tinted badges", () => {
    expect(pairs.size).toBeGreaterThan(0)
  })

  const cases = [...pairs.entries()].flatMap(([name, { tone, alpha }]) =>
    SURFACES.map((surface) => ({ name, tone, alpha, surface })),
  )
  it.each(cases)("text-$tone on bg-$name over $surface ≥ 4.5:1", ({ tone, alpha, surface }) => {
    const fg = color(tone)
    expect(contrastRatio(fg, tint(fg, color(surface), alpha))).toBeGreaterThanOrEqual(AA_TEXT)
  })
})
