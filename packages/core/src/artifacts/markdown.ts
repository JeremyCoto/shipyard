// Low-level reader for the artifact layout shared by every kind:
//
//   <header lines>
//   <blank line>
//   [optional preamble, e.g. "# Title"]
//   ## Summary
//   - 3 to 5 bullets
//   ## <Section> ...
//
// It reports structural problems only; each kind validates its own header and sections.

/** How the first lines of an artifact are read. */
export type HeaderStyle = "keys" | "verdict" | "title" | "none"

/** An artifact split into header, summary, sections and body. */
export interface MarkdownDocument {
  /** `KEY: value` pairs (style "keys"), `{ VERDICT }` (style "verdict") or `{ TITLE }` (style "title"). */
  readonly header: Readonly<Record<string, string>>
  readonly summary: readonly string[]
  /** Sections after the header, keyed by heading text (without `## `). Summary included. */
  readonly sections: ReadonlyMap<string, string>
  /** Everything after the Summary section, trimmed. */
  readonly body: string
}

/** Options for {@link readMarkdown}. */
export interface ReadOptions {
  readonly headerStyle: HeaderStyle
  readonly requireSummary: boolean
}

const KEY_LINE = /^[A-Z][A-Z_-]*:/
const BULLET = /^[-*][ \t]+\S/
/** Fewest bullets allowed in `## Summary`. */
export const SUMMARY_MIN = 3
/** Most bullets allowed in `## Summary`. */
export const SUMMARY_MAX = 5

interface Cursor {
  readonly lines: readonly string[]
  index: number
}

function lineAt(lines: readonly string[], index: number): string | undefined {
  return index < lines.length ? String(lines[index]) : undefined
}

/** Text after a list marker that a regex already matched, e.g. `- foo` → `foo`. */
function afterMarker(line: string, marker: RegExp): string {
  return line.trim().replace(marker, "").trim()
}

function readHeader(cursor: Cursor, style: HeaderStyle, issues: string[]): Record<string, string> {
  const header: Record<string, string> = {}
  const { lines } = cursor
  if (style === "none") return header

  if (style === "keys") {
    for (let line = lineAt(lines, cursor.index); line !== undefined && KEY_LINE.test(line);) {
      const colon = line.indexOf(":")
      const key = line.slice(0, colon)
      if (key in header) issues.push(`header: duplicate key ${key}`)
      header[key] = line.slice(colon + 1).trim()
      cursor.index++
      line = lineAt(lines, cursor.index)
    }
    if (Object.keys(header).length === 0)
      issues.push("header: expected `KEY: value` lines at the top")
  } else {
    const first = String(lineAt(lines, cursor.index)).trim()
    if (style === "title") {
      if (/^# \S/.test(first)) header.TITLE = first.slice(2).trim()
      else issues.push("header: expected a `# <title>` line at the top")
    } else if (first.length > 0 && !first.startsWith("#")) {
      header.VERDICT = first
    } else {
      issues.push("header: expected a verdict on the first line")
    }
    if (first.length > 0) cursor.index++
  }

  const next = lineAt(lines, cursor.index)
  if (next !== undefined && next.trim() !== "")
    issues.push("header: must be followed by a blank line")
  return header
}

function splitSections(lines: readonly string[], issues: string[]): Map<string, string> {
  const sections = new Map<string, string>()
  let current: string | null = null
  let buffer: string[] = []
  let inFence = false

  const flush = (): void => {
    if (current !== null) sections.set(current, buffer.join("\n").trim())
  }

  for (const line of lines) {
    if (/^(```|~~~)/.test(line.trim())) inFence = !inFence
    if (!inFence && line.startsWith("## ")) {
      flush()
      const name = line.slice(3).trim()
      if (sections.has(name)) issues.push(`section "${name}" appears more than once`)
      current = name
      buffer = []
    } else if (current !== null) {
      buffer.push(line)
    }
  }
  flush()
  return sections
}

function readSummary(sections: ReadonlyMap<string, string>, issues: string[]): string[] {
  const content = sections.get("Summary")
  if (content === undefined) {
    issues.push("missing section: ## Summary")
    return []
  }
  const bullets: string[] = []
  for (const line of content.split("\n")) {
    if (line.trim() === "") continue
    if (BULLET.test(line.trim())) bullets.push(afterMarker(line, /^[-*][ \t]+/))
    else issues.push("Summary must contain bullets only")
  }
  if (bullets.length < SUMMARY_MIN || bullets.length > SUMMARY_MAX) {
    issues.push(
      `Summary must have ${SUMMARY_MIN} to ${SUMMARY_MAX} bullets (found ${bullets.length})`,
    )
  }
  return bullets
}

/** Reads the shared artifact layout. Never throws; structural problems go to `issues`. */
export function readMarkdown(
  source: string,
  options: ReadOptions,
): { doc: MarkdownDocument; issues: string[] } {
  const issues: string[] = []
  const lines = source
    .replace(/\r\n?/g, "\n")
    .replace(/^\uFEFF/, "")
    .split("\n")
  const cursor: Cursor = { lines, index: 0 }
  const header = readHeader(cursor, options.headerStyle, issues)
  const rest = lines.slice(cursor.index)
  const sections = splitSections(rest, issues)

  let summary: string[] = []
  let body = ""
  if (options.requireSummary) {
    summary = readSummary(sections, issues)
    const firstSection = sections.keys().next().value
    if (firstSection !== undefined && firstSection !== "Summary") {
      issues.push("## Summary must be the first section")
    }
    const summaryAt = rest.findIndex((l) => l.trim() === "## Summary")
    if (summaryAt >= 0) {
      const after = rest.slice(summaryAt + 1)
      const nextHeading = after.findIndex((l) => l.startsWith("## "))
      body = nextHeading < 0 ? "" : after.slice(nextHeading).join("\n").trim()
    }
  } else {
    body = rest.join("\n").trim()
  }

  return { doc: { header, summary, sections, body }, issues }
}

/** Finds a section by name, ignoring case. */
export function section(doc: MarkdownDocument, name: string): string | undefined {
  const wanted = name.toLowerCase()
  for (const [key, value] of doc.sections) if (key.toLowerCase() === wanted) return value
  return undefined
}

/** Items of a numbered list (`1. foo` or `1) foo`), outside code fences. */
export function numberedItems(content: string): string[] {
  return content
    .split("\n")
    .map((l) => /^\s*\d+[.)][ \t]+(\S.*)$/.exec(l)?.[1]?.trim())
    .filter((v): v is string => v !== undefined)
}

/** Items of a bulleted or numbered list. */
export function listItems(content: string): string[] {
  return content
    .split("\n")
    .map((l) => /^\s*(?:[-*]|\d+[.)])[ \t]+(\S.*)$/.exec(l)?.[1]?.trim())
    .filter((v): v is string => v !== undefined)
}

/** One `[x]` / `[ ]` item of a checklist. */
export interface ChecklistItem {
  readonly checked: boolean
  readonly text: string
}

/** Items like `- [x] done` or `1. [ ] pending`. */
export function checklistItems(content: string): ChecklistItem[] {
  const items: ChecklistItem[] = []
  const marker = /^(?:[-*]|\d+[.)])[ \t]+\[[ xX]\]/
  for (const line of content.split("\n")) {
    if (!marker.test(line.trim())) continue
    const box = line.slice(line.indexOf("[") + 1, line.indexOf("[") + 2)
    items.push({ checked: box !== " ", text: afterMarker(line, marker) })
  }
  return items
}
