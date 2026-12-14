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
  { href: "/replay", label: "Replay", description: "A recorded job, step by step" },
  { href: "/architecture", label: "Architecture", description: "How the planes fit together" },
]

export const REPO_URL = "https://github.com/JeremyCoto/shipyard"

/** A file in the repository on GitHub. */
export const repoFileUrl = (path: string): string => `${REPO_URL}/blob/main/${path}`

export interface ExternalLink {
  href: string
  label: string
  kind: "guide" | "decisions" | "source"
}

/** Documentation that lives in the repository rather than in the app. */
export const RESOURCE_LINKS: readonly ExternalLink[] = [
  { href: repoFileUrl("docs/USAGE.md"), label: "Usage guide", kind: "guide" },
  { href: `${REPO_URL}/tree/main/docs/adr`, label: "Decision records", kind: "decisions" },
  { href: REPO_URL, label: "Source code", kind: "source" },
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
  jobs: { label: "Board", href: "/board" },
  replay: { label: "Replay", href: "/replay" },
  architecture: { label: "Architecture", href: "/architecture" },
  design: { label: "Design system", href: "/design" },
}

/** The trail shown in the top bar, derived from the URL alone. */
export function breadcrumbsFor(pathname: string): Crumb[] {
  const [section, slug] = pathname.split("/").filter(Boolean)
  if (!section) return [{ label: "Overview" }]
  const known = SECTION_LABEL[section]
  if (!known) return [{ label: "Not found" }]
  if (!slug) return [{ label: known.label }]
  return [
    { label: known.label, href: known.href },
    { label: decodeURIComponent(slug), mono: true },
  ]
}
