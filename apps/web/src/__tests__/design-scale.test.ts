// Guards the design system: spacing on the 4px grid, type sizes from the scale in globals.css.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const SRC = fileURLToPath(new URL("..", import.meta.url))

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sourceFiles(path)
    return /\.(tsx|ts)$/.test(name) && !name.endsWith(".generated.ts") ? [path] : []
  })
}

const SPACING =
  "(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|right|bottom|left|scroll-p|scroll-px|scroll-py|scroll-m|scroll-mx|scroll-my)"
// Half steps (2, 6, 10, 14px …) and pixel values off the 4px grid.
const OFF_GRID = new RegExp(`(?<![\\w-])-?${SPACING}-(?:\\d+\\.5|\\[(\\d+)px\\])(?![\\w.])`, "g")
const OFF_SCALE_TEXT =
  /(?<![\w-])text-(?:xs|sm|base|lg|xl|[2-9]xl|2xs|\[\d+(?:\.\d+)?(?:px|rem)\])(?![\w-])/g

function violations(pattern: RegExp, accept: (match: RegExpExecArray) => boolean = () => false) {
  const found: string[] = []
  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, "utf8")
    for (const match of text.matchAll(pattern)) {
      if (accept(match)) continue
      const line = text.slice(0, match.index).split("\n").length
      found.push(`${relative(SRC, file)}:${String(line)} ${match[0]}`)
    }
  }
  return found
}

describe("design scale", () => {
  it("keeps spacing on the 4px grid", () => {
    const px = (m: RegExpExecArray) => m[1] !== undefined && Number(m[1]) % 4 === 0
    expect(violations(OFF_GRID, px)).toEqual([])
  })

  it("merges classes only through the token-aware cn", () => {
    const direct = sourceFiles(SRC)
      .filter((file) => !file.endsWith(join("lib", "utils.ts")))
      .filter((file) => /from "cn(?:\/[a-z]+)?"/.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file))
    expect(direct).toEqual([])
  })

  it("uses only the type sizes the design system defines", () => {
    expect(violations(OFF_SCALE_TEXT)).toEqual([])
  })
})
