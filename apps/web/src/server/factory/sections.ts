/** The text under a `## Heading` of an artifact, up to the next heading; empty if absent. */
import "server-only"
export function section(markdown: string, heading: string): string {
  const lines = markdown.split("\n")
  const start = lines.findIndex(
    (line) => line.trim().toLowerCase() === `## ${heading.toLowerCase()}`,
  )
  if (start === -1) return ""
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.startsWith("## "))
  return (end === -1 ? rest : rest.slice(0, end)).join("\n").trim()
}

/** The first paragraph of a section, collapsed to one line, for a short GitHub comment. */
export function firstParagraph(markdown: string, heading: string): string {
  const text = section(markdown, heading).split(/\n\s*\n/)[0] ?? ""
  return text.replace(/\s+/g, " ").trim()
}
