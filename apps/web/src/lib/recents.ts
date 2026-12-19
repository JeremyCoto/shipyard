import type { SearchEntry } from "./search"

/** How many recent picks the palette remembers. */
export const RECENT_LIMIT = 5
export const RECENTS_KEY = "shipyard:palette-recents"

/** What is remembered of a pick: enough to show it again, nothing else. */
export interface RecentPick {
  id: string
  title: string
  href: string
  number?: number
}

/** The newest pick first, without duplicates, at most RECENT_LIMIT. Actions are not kept. */
export function rememberPick(list: readonly RecentPick[], entry: SearchEntry): RecentPick[] {
  if (entry.action !== undefined || entry.href === "" || entry.disabled === true) return [...list]
  const pick: RecentPick = {
    id: entry.id,
    title: entry.title,
    href: entry.href,
    ...(entry.number === undefined ? {} : { number: entry.number }),
  }
  return [pick, ...list.filter((p) => p.id !== entry.id)].slice(0, RECENT_LIMIT)
}

/** A path on this site: "/board", never "//elsewhere.example". */
const isSitePath = (href: string) => href.startsWith("/") && !href.startsWith("//")

/** Reads what was stored, dropping anything that does not look like a pick. */
export function parseRecents(raw: string | null): RecentPick[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value
      .filter(
        (p): p is RecentPick =>
          typeof p === "object" &&
          p !== null &&
          typeof (p as RecentPick).id === "string" &&
          typeof (p as RecentPick).title === "string" &&
          typeof (p as RecentPick).href === "string" &&
          isSitePath((p as RecentPick).href) &&
          ((p as RecentPick).number === undefined || typeof (p as RecentPick).number === "number"),
      )
      .slice(0, RECENT_LIMIT)
  } catch {
    return []
  }
}
