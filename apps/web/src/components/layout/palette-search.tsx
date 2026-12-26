"use client"

import { ArrowRight, ArrowUpRight, CircleDot, Clock, Columns3, FileText, Zap } from "lucide-react"
import { useEffect, useMemo, useState, type ComponentType } from "react"
import { z } from "zod"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"
import { parseRecents, RECENTS_KEY, type RecentPick } from "@/lib/recents"
import {
  firstValue,
  SEARCH_GROUPS,
  searchEntries,
  type SearchEntry,
  type SearchGroup,
} from "@/lib/search"
import { ACTION_ENTRIES, STATIC_ENTRIES } from "@/lib/search-entries"

// Zod probes `new Function` once to decide whether it may compile validators; the page CSP
// forbids eval, so the probe would be reported as a violation. Parse without compiling instead.
z.config({ jitless: true })

const SEARCH_URL = "/api/search"

const entrySchema = z.object({
  id: z.string(),
  group: z.enum(SEARCH_GROUPS),
  title: z.string(),
  hint: z.string(),
  href: z.string().startsWith("/"),
  keywords: z.array(z.string()),
  number: z.number().int().optional(),
})
const responseSchema = z.object({ entries: z.array(entrySchema) })

type IndexStatus = "loading" | "ready" | "error"

interface IndexState {
  status: IndexStatus
  entries: readonly SearchEntry[]
}

// The last index fetched, kept for the session: reopening the palette shows it at once while
// a fresh copy loads, so results never flash "no matches" before the jobs arrive.
let cachedEntries: readonly SearchEntry[] | null = null
let inflight: Promise<readonly SearchEntry[]> | null = null

async function fetchIndex(signal?: AbortSignal): Promise<readonly SearchEntry[]> {
  const response = await fetch(SEARCH_URL, { cache: "no-store", ...(signal ? { signal } : {}) })
  if (!response.ok) throw new Error(`search index: HTTP ${String(response.status)}`)
  const parsed = responseSchema.safeParse(await response.json())
  if (!parsed.success) throw new Error("search index: unexpected response")
  // Optional fields are dropped, not set to undefined, to match SearchEntry exactly.
  const entries = parsed.data.entries.map(({ number, ...rest }): SearchEntry =>
    number === undefined ? rest : { ...rest, number },
  )
  cachedEntries = entries
  return entries
}

/** Loads the index ahead of time, once, so the first search is instant. Errors wait for open. */
export function warmSearchIndex(): void {
  if (cachedEntries !== null || inflight !== null) return
  inflight = fetchIndex()
    .catch(() => [])
    .finally(() => {
      inflight = null
    })
}

/** Jobs and docs come from the server each time the palette opens, so they are never stale. */
function useSearchIndex(): IndexState {
  const [state, setState] = useState<IndexState>(() =>
    cachedEntries === null
      ? { status: "loading", entries: [] }
      : { status: "ready", entries: cachedEntries },
  )
  useEffect(() => {
    const controller = new AbortController()
    fetchIndex(controller.signal)
      .then((entries) => {
        setState({ status: "ready", entries })
      })
      .catch(() => {
        // Pages and docs keep working; jobs come back on the next open.
        if (controller.signal.aborted) return
        setState((current) =>
          current.entries.length > 0 ? current : { status: "error", entries: [] },
        )
      })
    return () => {
      controller.abort()
    }
  }, [])
  return state
}

const GROUP_ICON: Record<SearchGroup, ComponentType<{ className?: string }>> = {
  Jobs: CircleDot,
  Pages: ArrowRight,
  Stages: Columns3,
  Docs: FileText,
  Actions: Zap,
}

/** The picks remembered on this device, read once when the palette opens. */
function useRecents(): readonly RecentPick[] {
  const [recents] = useState<readonly RecentPick[]>(() => {
    try {
      return parseRecents(window.localStorage.getItem(RECENTS_KEY))
    } catch {
      return []
    }
  })
  return recents
}

function recentEntry(pick: RecentPick): SearchEntry {
  return {
    id: `recent-${pick.id}`,
    group: "Jobs",
    title: pick.title,
    hint: "Recent",
    href: pick.href,
    keywords: [],
    ...(pick.number === undefined ? {} : { number: pick.number }),
  }
}

const MOVE_KEYS = new Set(["ArrowDown", "ArrowUp", "Home", "End", "PageDown", "PageUp"])
/** cmdk's own ctrl+n/j/p/k bindings move the highlight too. */
const CTRL_MOVE_KEYS = new Set(["n", "j", "p", "k"])

/** The palette's body: one input, results grouped and ranked by `searchEntries`. */
export function PaletteSearch({ onPick }: { onPick: (entry: SearchEntry) => void }) {
  const [query, setQuery] = useState("")
  const index = useSearchIndex()
  const recents = useRecents()
  const sections = useMemo(
    () => searchEntries(query, [...index.entries, ...STATIC_ENTRIES, ...ACTION_ENTRIES]),
    [query, index.entries],
  )
  const showRecents = query.trim() === "" && recents.length > 0
  const hasJobs = sections.some((s) => s.group === "Jobs")
  // The first row stays highlighted until the person moves the highlight, so jobs that arrive
  // a moment after the palette opens do not leave some other row selected.
  const [selected, setSelected] = useState("")
  const [moved, setMoved] = useState(false)
  const first = firstValue(showRecents ? recents : [], sections)

  return (
    <Command
      shouldFilter={false}
      loop
      value={moved && selected !== "" ? selected : first}
      onValueChange={setSelected}
      onKeyDown={(event) => {
        if (MOVE_KEYS.has(event.key) || (event.ctrlKey && CTRL_MOVE_KEYS.has(event.key))) {
          setMoved(true)
        }
      }}
    >
      <CommandInput
        value={query}
        onValueChange={(value) => {
          setQuery(value)
          setMoved(false)
        }}
        placeholder="Search jobs, pages, stages and docs"
      />
      <CommandList
        onPointerMove={() => {
          setMoved(true)
        }}
      >
        {index.status === "loading" && !hasJobs ? (
          <p role="status" className="px-4 pt-3 text-footnote text-text-muted">
            Loading jobs…
          </p>
        ) : null}
        {index.status === "error" ? (
          <p role="status" className="px-4 pt-3 text-footnote text-text-muted">
            Jobs are unavailable right now; pages and docs still work.
          </p>
        ) : null}
        {index.status === "loading" ? null : (
          <CommandEmpty>
            <span className="block text-label text-text">No matches for “{query.trim()}”</span>
            <span className="mt-1 block text-footnote text-text-muted">
              Try an issue number, a word from a title or a stage.
            </span>
          </CommandEmpty>
        )}
        {showRecents ? (
          <CommandGroup heading="Recent">
            {recents.map((pick) => (
              <CommandItem
                key={`recent-${pick.id}`}
                value={`recent-${pick.id}`}
                onSelect={() => {
                  onPick(recentEntry(pick))
                }}
              >
                <Clock aria-hidden />
                <span className="min-w-0 truncate">
                  {pick.number === undefined ? null : (
                    <span className="mr-1 font-mono text-text-muted">#{pick.number}</span>
                  )}
                  {pick.title}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {sections.map((section) => {
          const Icon = GROUP_ICON[section.group]
          return (
            <CommandGroup key={section.group} heading={section.group}>
              {section.entries.map((entry) => (
                <CommandItem
                  key={entry.id}
                  value={entry.id}
                  disabled={entry.disabled === true}
                  onSelect={() => {
                    onPick(entry)
                  }}
                >
                  {entry.external === true ? <ArrowUpRight aria-hidden /> : <Icon aria-hidden />}
                  <span className="min-w-0 truncate">
                    {entry.number === undefined ? null : (
                      <span className="mr-1 font-mono text-text-muted">#{entry.number}</span>
                    )}
                    {entry.title}
                  </span>
                  <CommandShortcut className="flex max-w-[45%] items-center gap-2 truncate">
                    <span className="truncate">{entry.hint}</span>
                    {entry.shortcut ? (
                      <span className="flex shrink-0 items-center gap-1">
                        {entry.shortcut.map((key) => (
                          <Kbd key={key}>{key}</Kbd>
                        ))}
                      </span>
                    ) : null}
                  </CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )
        })}
      </CommandList>
      <div
        aria-hidden
        className="flex items-center gap-4 border-t px-4 py-2 text-footnote text-text-faint pointer-coarse:hidden"
      >
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          move
        </span>
        <span className="flex items-center gap-1">
          <Kbd>↵</Kbd>
          open
        </span>
        <span className="flex items-center gap-1">
          <Kbd>esc</Kbd>
          close
        </span>
      </div>
    </Command>
  )
}
