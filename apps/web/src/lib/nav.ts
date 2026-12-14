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
  { href: "/architecture", label: "Architecture", description: "How the planes fit together" },
]

export const REPO_URL = "https://github.com/JeremyCoto/shipyard"

/** A file in the repository on GitHub. */
export const repoFileUrl = (path: string): string => `${REPO_URL}/blob/main/${path}`
