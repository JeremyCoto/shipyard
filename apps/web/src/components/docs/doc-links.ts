import type { Route } from "next"

export type DocLink =
  | { kind: "internal"; href: Route }
  | { kind: "anchor"; href: string }
  | { kind: "external"; href: string }
  | { kind: "text" }

const ADR_FILE = /^(?:\.\/|adr\/)?(\d{3}-[a-z0-9-]+)\.md(#.*)?$/

/**
 * Where a link written for GitHub goes inside the app. Docs link to each other by relative
 * path; those become app routes, anything else in the repository stays plain text until the
 * repository is public.
 */
export function resolveDocLink(href: string | undefined): DocLink {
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
  return { kind: "text" }
}
