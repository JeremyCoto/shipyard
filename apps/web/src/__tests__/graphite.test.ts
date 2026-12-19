// Graphite chrome, colored work: links, buttons, focus and surfaces stay gray. Hue is kept for
// the pipeline's stage tones, the live dot and the architecture's violet flow, each in its place.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const SRC = fileURLToPath(new URL("..", import.meta.url))
const css = readFileSync(join(SRC, "app", "globals.css"), "utf8")

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sourceFiles(path)
    return /\.(tsx|ts|css)$/.test(name) && !name.endsWith(".generated.ts") ? [path] : []
  })
}

function matches(pattern: RegExp, skip: (file: string) => boolean = () => false): string[] {
  return sourceFiles(SRC)
    .filter((file) => !skip(relative(SRC, file)))
    .flatMap((file) => {
      const text = readFileSync(file, "utf8")
      return [...text.matchAll(pattern)].map((m) => {
        const line = text.slice(0, m.index).split("\n").length
        return `${relative(SRC, file)}:${String(line)} ${m[0]}`
      })
    })
}

const isNeutral = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
  return r === g && g === b
}

describe("graphite palette", () => {
  it("defines only grays, plus the live dot, the stage tones and the flow", () => {
    const root = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ""
    const chromatic = [...root.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)]
      .filter(([, , hex]) => !isNeutral(hex ?? ""))
      .map(([, name]) => name)
    expect(chromatic.sort()).toEqual([
      "active",
      "danger",
      "flow",
      "live",
      "merged",
      "success",
      "warning",
    ])
  })

  it("uses no Tailwind hue in any class", () => {
    const hue =
      /(?<![\w-])(?:text|bg|border|ring|fill|stroke|outline|from|to|via|decoration|accent|shadow|divide)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g
    expect(matches(hue)).toEqual([])
  })

  it("keeps the stage tones on the pipeline and its stages", () => {
    const stage =
      /(?<![\w-])(?:text|bg|border|ring|fill|stroke|outline|decoration|shadow)-(?:active|success|warning|merged)(?![\w-])|var\(--(?:active|success|warning|merged)\)/g
    const owners = new Set([
      join("lib", "stages.ts"),
      join("components", "pipeline", "pipeline-node.tsx"),
      join("components", "pipeline", "pipeline-diagram.tsx"),
      join("components", "overview", "pipeline-line.tsx"),
      join("components", "layout", "sidebar-stage-links.tsx"),
      join("components", "architecture", "architecture-canvas.tsx"),
      join("components", "architecture", "sequence-walkthrough.tsx"),
      join("app", "globals.css"),
    ])
    expect(matches(stage, (f) => owners.has(f))).toEqual([])
  })

  // Merged (light violet) and flow (violet) share a hue family; they stay apart by never meeting.
  it("keeps merged off the architecture, where the violet means flow", () => {
    const merged = /(?<![\w-])(?:text|bg|border|fill|stroke|ring)-merged\b|var\(--merged\)/g
    const architecture = (f: string) => !f.startsWith(join("components", "architecture"))
    expect(matches(merged, architecture)).toEqual([])
  })

  it("spends the violet only on the architecture's flow", () => {
    const flow = /(?<![\w-])(?:text|bg|border|fill|stroke)-flow\b|var\(--flow\)/g
    const owners = new Set([
      join("components", "architecture", "architecture-canvas.tsx"),
      join("components", "architecture", "sequence-walkthrough.tsx"),
      join("app", "globals.css"),
    ])
    expect(matches(flow, (f) => owners.has(f))).toEqual([])
  })

  it("keeps hex colors in the token files only", () => {
    const hex = /#[0-9a-f]{6}\b/gi
    const allowed = new Set([join("app", "globals.css"), join("lib", "palette.ts")])
    expect(matches(hex, (f) => allowed.has(f))).toEqual([])
  })

  it("spends the green only on the connection", () => {
    const live = /(?<![\w-])(?:bg|text|border)-live\b/g
    const owners = new Set([
      join("components", "live", "live-updates.tsx"),
      join("components", "overview", "live-dot.tsx"),
    ])
    expect(matches(live, (f) => owners.has(f))).toEqual([])
  })
})
