"use client"

import { ArrowRight, ArrowUpRight, CircleDot, Columns3, FileText } from "lucide-react"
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
import { SEARCH_GROUPS, searchEntries, type SearchEntry, type SearchGroup } from "@/lib/search"
import { STATIC_ENTRIES } from "@/lib/search-entries"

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
}

/** The palette's body: one input, results grouped and ranked by `searchEntries`. */
export function PaletteSearch({ onPick }: { onPick: (entry: SearchEntry) => void }) {
  const [query, setQuery] = useState("")
  const index = useSearchIndex()
  const sections = useMemo(
    () => searchEntries(query, [...index.entries, ...STATIC_ENTRIES]),
    [query, index.entries],
  )
  const hasJobs = sections.some((s) => s.group === "Jobs")

  return (
    <Command shouldFilter={false} loop>
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search jobs, pages, stages and docs"
      />
      <CommandList>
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
                  <CommandShortcut className="max-w-[45%] truncate">{entry.hint}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )
        })}
      </CommandList>
    </Command>
  )
}
