import type { Route } from "next"

export interface NavItem {
  href: Route
  label: string
  description: string
}

/** Primary navigation. Pages join this list as they ship. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Overview", description: "The factory at a glance" },
]

export const REPO_URL = "https://github.com/JeremyCoto/shipyard"
