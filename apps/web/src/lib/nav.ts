import type { Route } from "next"

export interface NavItem {
  href: Route
  label: string
  description: string
}

/** Primary navigation. Pages join this list as they ship. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Overview", description: "The factory at a glance" },
  { href: "/board", label: "Board", description: "Every job, by stage, live" },
  { href: "/waiting", label: "Waiting", description: "Jobs paused on a person" },
  { href: "/replay", label: "Replay", description: "A recorded job, step by step" },
  { href: "/architecture", label: "Architecture", description: "How the planes fit together" },
  { href: "/try", label: "Try it", description: "Send a curated request, watch it live" },
]

const SOURCE_PATTERN = /^https:\/\/github\.com\/JeremyCoto\/shipyard$/

/** Only the project's own repository is accepted as a source link. */
export function parseSourceUrl(value: string | undefined): string | null {
  const trimmed = value?.trim().replace(/\/$/, "")
  return trimmed && SOURCE_PATTERN.test(trimmed) ? trimmed : null
}

/**
 * The public repository. Set NEXT_PUBLIC_SOURCE_URL once github.com/JeremyCoto/shipyard is
 * public; until then source links render disabled instead of pointing at a 404.
 */
export const SOURCE_URL: string | null = parseSourceUrl(process.env.NEXT_PUBLIC_SOURCE_URL)

export const SOURCE_UNAVAILABLE = "Available when the repo is public"

export type ResourceLink =
  | { kind: "guide" | "decisions"; label: string; href: Route }
  | { kind: "source"; label: string; href: string | null }

/** Documentation and code, in the sidebar, the palette and the footer. */
export const RESOURCE_LINKS: readonly ResourceLink[] = [
  { kind: "guide", label: "Usage guide", href: "/docs/usage" },
  { kind: "decisions", label: "Decision records", href: "/docs/decisions" },
  { kind: "source", label: "Source code", href: SOURCE_URL },
]

/** Whether a nav item is the current section ("/" only matches itself). */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(`${href}/`)
}

export interface Crumb {
  label: string
  /** Omitted for the current page. */
  href?: Route
  /** Slugs and ids read better in the mono face. */
  mono?: boolean
}

const SECTION_LABEL: Record<string, { label: string; href: Route }> = {
  board: { label: "Board", href: "/board" },
  waiting: { label: "Waiting on a person", href: "/waiting" },
  jobs: { label: "Board", href: "/board" },
  replay: { label: "Replay", href: "/replay" },
  architecture: { label: "Architecture", href: "/architecture" },
  design: { label: "Design system", href: "/design" },
  try: { label: "Try it", href: "/try" },
  operator: { label: "Operator", href: "/operator" },
}

const DOCS_SECTION: Record<string, { label: string; href: Route }> = {
  usage: { label: "Usage guide", href: "/docs/usage" },
  decisions: { label: "Decision records", href: "/docs/decisions" },
}

/** The trail shown in the top bar, derived from the URL alone. */
export function breadcrumbsFor(pathname: string): Crumb[] {
  const [section, slug, detail] = pathname.split("/").filter(Boolean)
  if (!section) return [{ label: "Overview" }]
  if (section === "docs") {
    const doc = slug ? DOCS_SECTION[slug] : undefined
    if (!doc) return [{ label: "Not found" }]
    if (!detail) return [{ label: doc.label }]
    return [
      { label: doc.label, href: doc.href },
      { label: decodeURIComponent(detail), mono: true },
    ]
  }
  const known = SECTION_LABEL[section]
  if (!known) return [{ label: "Not found" }]
  if (!slug) return [{ label: known.label }]
  return [
    { label: known.label, href: known.href },
    { label: decodeURIComponent(slug), mono: true },
  ]
}
