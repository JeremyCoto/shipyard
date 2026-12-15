// Ranks what the command palette can open: jobs, pages, board stages and docs. Exact matches
// come first and nothing is matched letter by letter, so "stats" never finds "Spec".

export const SEARCH_GROUPS = ["Jobs", "Pages", "Stages", "Docs"] as const
export type SearchGroup = (typeof SEARCH_GROUPS)[number]

export interface SearchEntry {
  id: string
  group: SearchGroup
  title: string
  /** One short line shown beside the title. */
  hint: string
  href: string
  /** Extra words that may match: stage, risk, surfaces, section names. */
  keywords: readonly string[]
  /** Issue number, for jobs. */
  number?: number
  /** Opens in a new tab (the repository). */
  external?: boolean
  /** Shown but not selectable, with the hint explaining why. */
  disabled?: boolean
}

export interface SearchSection {
  group: SearchGroup
  entries: SearchEntry[]
}

const SCORE = {
  exactNumber: 1000,
  exactTitle: 900,
  titlePrefix: 800,
  numberPrefix: 700,
  titleWords: 600,
  keywordWords: 300,
  titleSubstring: 200,
} as const

const MIN_SUBSTRING = 3
/** How many entries a group shows before anything is typed; the rest wait for a query. */
const EMPTY_LIMIT: Partial<Record<SearchGroup, number>> = { Jobs: 5, Docs: 3 }

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

/** How well an entry matches; 0 means it does not match at all. */
export function scoreEntry(query: string, entry: SearchEntry): number {
  const q = query.trim().toLowerCase().replace(/^#/, "")
  if (q === "") return 0
  if (/^\d+$/.test(q)) {
    if (entry.number === undefined) return 0
    const n = String(entry.number)
    if (n === q) return SCORE.exactNumber
    return n.startsWith(q) ? SCORE.numberPrefix : 0
  }
  const title = entry.title.toLowerCase()
  if (title === q) return SCORE.exactTitle
  if (title.startsWith(q)) return SCORE.titlePrefix
  const tokens = words(q)
  const titleWords = words(title)
  const inTitle = (t: string) => titleWords.some((w) => w.startsWith(t))
  if (tokens.length > 0 && tokens.every(inTitle)) return SCORE.titleWords
  const extra = [
    ...words([entry.hint, ...entry.keywords].join(" ")),
    ...(entry.number === undefined ? [] : [String(entry.number)]),
  ]
  const anywhere = (t: string) => inTitle(t) || extra.some((w) => w.startsWith(t))
  if (tokens.length > 0 && tokens.every(anywhere)) return SCORE.keywordWords
  if (q.length >= MIN_SUBSTRING && title.includes(q)) return SCORE.titleSubstring
  return 0
}

/**
 * Matching entries grouped and ranked: within a group by score, then in the given order; groups
 * by their best match. With no query, the first few of each group, in group order.
 */
export function searchEntries(query: string, entries: readonly SearchEntry[]): SearchSection[] {
  if (query.trim() === "") {
    return SEARCH_GROUPS.flatMap((group) => {
      const inGroup = entries.filter((e) => e.group === group)
      const limit = EMPTY_LIMIT[group]
      const shown = limit === undefined ? inGroup : inGroup.slice(0, limit)
      return shown.length > 0 ? [{ group, entries: shown }] : []
    })
  }
  const scored = entries
    .map((entry, index) => ({ entry, index, score: scoreEntry(query, entry) }))
    .filter((s) => s.score > 0)
  const sections = SEARCH_GROUPS.flatMap((group) => {
    const inGroup = scored
      .filter((s) => s.entry.group === group)
      .sort((a, b) => b.score - a.score || a.index - b.index)
    const best = inGroup[0]?.score ?? 0
    return inGroup.length > 0 ? [{ group, best, entries: inGroup.map((s) => s.entry) }] : []
  })
  return sections
    .sort(
      (a, b) => b.best - a.best || SEARCH_GROUPS.indexOf(a.group) - SEARCH_GROUPS.indexOf(b.group),
    )
    .map(({ group, entries: found }) => ({ group, entries: found }))
}
