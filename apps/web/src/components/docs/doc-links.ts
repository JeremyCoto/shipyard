import type { Route } from "next"

export type DocLink =
  | { kind: "internal"; href: Route }
  | { kind: "anchor"; href: string }
  | { kind: "external"; href: string }
  /** A file or folder of the repository, as a path from its root. */
  | { kind: "source"; path: string }
  | { kind: "text" }

/** The folder a document lives in, as a path from the repository root. */
export type DocBase = "docs" | "docs/adr"

const SAFE_PATH = /^[\w./-]+$/

/** Resolves `href` against `base` inside the repository, or null when it leaves it. */
function repoPath(href: string, base: DocBase): string | null {
  if (!SAFE_PATH.test(href)) return null
  const parts = base.split("/")
  for (const segment of href.split("/")) {
    if (segment === "" || segment === ".") continue
    if (segment === "..") {
      if (parts.length === 0) return null
      parts.pop()
    } else parts.push(segment)
  }
  return parts.length === 0 ? null : parts.join("/")
}

const ADR_FILE = /^(?:\.\/|adr\/)?(\d{3}-[a-z0-9-]+)\.md(#.*)?$/

/**
 * Where a link written for GitHub goes inside the app. Docs link to each other by relative
 * path; those become app routes. Any other file of the repository becomes a source path, linked
 * once the repository is public.
 */
export function resolveDocLink(href: string | undefined, base: DocBase = "docs"): DocLink {
  if (!href) return { kind: "text" }
  if (href.startsWith("#")) return { kind: "anchor", href }
  if (href.startsWith("https://")) return { kind: "external", href }
  const adr = ADR_FILE.exec(href)
  if (adr?.[1]) return { kind: "internal", href: `/docs/decisions/${adr[1]}` as Route }
  if (href === "adr/" || href === "adr" || href === "README.md") {
    return { kind: "internal", href: "/docs/decisions" }
  }
  if (href === "ARCHITECTURE.md" || href === "../ARCHITECTURE.md") {
    return { kind: "internal", href: "/architecture" }
  }
  if (href === "GUIDE.md" || href === "../GUIDE.md")
    return { kind: "internal", href: "/docs/usage" }
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: "text" }
  const path = repoPath(href.replace(/#.*$/, ""), base)
  return path ? { kind: "source", path } : { kind: "text" }
}
