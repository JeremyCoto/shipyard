/** The shallowest heading the source uses (1 for "#"), skipping fenced code. */
export function topHeading(source: string): number {
  let fenced = false
  let top = 6
  for (const line of source.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    const match = fenced ? null : /^ {0,3}(#{1,6})\s/.exec(line)
    if (match?.[1]) top = Math.min(top, match[1].length)
  }
  return top
}

/** One "KEY: value" line from the top of an artifact. */
export interface HeaderField {
  key: string
  value: string
}

const HEADER_LINE = /^([A-Z][A-Z_ ]*[A-Z]):\s*(.*)$/

/**
 * Artifacts open with parseable "DECISION: ACCEPT" lines. They read best as a small table, so
 * they are split from the Markdown that follows; a body without them comes back unchanged.
 */
export function splitHeader(source: string): { fields: HeaderField[]; body: string } {
  const lines = source.split("\n")
  const fields: HeaderField[] = []
  let index = 0
  for (; index < lines.length; index++) {
    const match = HEADER_LINE.exec(lines[index]?.trim() ?? "")
    if (!match?.[1] || match[2] === undefined) break
    fields.push({ key: match[1], value: match[2] })
  }
  if (fields.length === 0) return { fields, body: source }
  return {
    fields,
    body: lines
      .slice(index)
      .join("\n")
      .replace(/^\s*\n/, ""),
  }
}
