"use client"

import { RISK_LEVELS, SURFACES } from "@shipyard/core"
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react"
import type { Route } from "next"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState, useTransition, type ComponentProps } from "react"
import { Button } from "@/components/ui/button"
import {
  hasActiveFilters,
  OUTCOMES,
  serializeBoardFilters,
  type BoardFilters,
} from "@/lib/board-filters"
import { Kbd } from "@/components/ui/kbd"
import { canUsePageShortcut } from "@/lib/keyboard"
import { cn } from "@/lib/utils"

const SEARCH_DEBOUNCE_MS = 250

const OUTCOME_LABEL: Record<(typeof OUTCOMES)[number], string> = {
  active: "In progress",
  needs_human: "Waiting on a person",
  merged: "Merged",
  rejected: "Rejected",
}

interface BoardFilterBarProps {
  filters: BoardFilters
  /** What the server decided when the URL does not say (samples shown or hidden). */
  showingSamples: boolean
}

const CONTROL =
  "touch-target h-8 rounded-full text-label text-text ring-1 ring-(--hairline) ring-inset transition-colors hover:bg-(--hover-tint) focus-within:ring-2 focus-within:ring-focus"

interface FilterChipProps extends Omit<ComponentProps<"select">, "id" | "value"> {
  label: string
  value: string
  /** Clears just this filter; the chip shows a remove button while it is set. */
  onClear: () => void
}

/**
 * One filter as a chip: the label and the chosen value read as one pill, and a set filter can
 * be removed on its own. The native select underneath keeps the keyboard and the phone picker.
 * WebKit ignores the height of a select that keeps its native look, so the native appearance
 * is off and the chevron is ours.
 */
function FilterChip({ label, value, onClear, className, ...props }: FilterChipProps) {
  const id = useId()
  const set = value !== ""
  return (
    <span
      className={cn(
        CONTROL,
        "relative inline-flex items-center",
        set && "bg-raised ring-(--hairline-strong)",
        className,
      )}
    >
      <label htmlFor={id} className="cursor-pointer pr-1 pl-3 text-text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        {...props}
        className={cn(
          "h-full cursor-pointer appearance-none bg-transparent pl-1 font-medium text-text outline-none",
          set ? "pr-2" : "pr-8",
        )}
      />
      {set ? (
        <button
          type="button"
          aria-label={`Clear the ${label.toLowerCase()} filter`}
          onClick={onClear}
          className="mr-1 flex size-6 touch-target items-center justify-center rounded-full text-text-muted hover:bg-(--hover-tint) hover:text-text focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      ) : (
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-text-faint"
        />
      )}
    </span>
  )
}

/** j and k walk the cards in reading order, column by column. */
function moveCard(step: 1 | -1) {
  const cards = [...document.querySelectorAll<HTMLAnchorElement>("[data-board] a[data-card-link]")]
  if (cards.length === 0) return
  const index = cards.indexOf(document.activeElement as HTMLAnchorElement)
  const next = index === -1 ? (step === 1 ? 0 : cards.length - 1) : index + step
  const card = cards[Math.min(Math.max(next, 0), cards.length - 1)]
  card?.focus()
  card?.scrollIntoView({ block: "nearest", inline: "nearest" })
}

export function BoardFilterBar({ filters, showingSamples }: BoardFilterBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState(filters.query)
  const searchId = useId()
  const moreId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  // Phones show the search alone; the other filters open from one button.
  const [moreOpen, setMoreOpen] = useState(false)
  const activeCount = [filters.risk, filters.surface, filters.outcome].filter(Boolean).length

  // Two quick changes must both stick: each one builds on the last one applied, not on the
  // props, which only catch up once the URL has changed.
  const latest = useRef(filters)
  useEffect(() => {
    latest.current = filters
  }, [filters])

  const apply = (patch: Partial<BoardFilters>) => {
    const next = { ...latest.current, ...patch }
    latest.current = next
    const qs = serializeBoardFilters(next)
    startTransition(() => {
      router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false })
    })
  }

  // Search applies while typing, without a request per keystroke.
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(
    () => () => {
      clearTimeout(searchTimer.current)
    },
    [],
  )

  const clearAll = () => {
    setQuery("")
    clearTimeout(searchTimer.current)
    apply({
      risk: null,
      surface: null,
      outcome: null,
      column: null,
      query: "",
      samples: latest.current.samples,
    })
  }

  // Board shortcuts: j and k walk the cards (Enter opens one), / jumps to the search and
  // Escape clears the filters. They stay out of the way while a dialog is open or a field has
  // the keyboard, apart from Escape in the search box.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
      if (document.querySelector('[role="dialog"]')) return
      const inSearch = event.target === searchRef.current
      if (event.key === "Escape" && inSearch) {
        if (searchRef.current?.value) {
          event.preventDefault()
          setQuery("")
          clearTimeout(searchTimer.current)
          apply({ query: "" })
        } else searchRef.current?.blur()
        return
      }
      if (!canUsePageShortcut(event)) return
      if (event.key === "j" || event.key === "k") {
        event.preventDefault()
        moveCard(event.key === "j" ? 1 : -1)
      } else if (event.key === "/") {
        event.preventDefault()
        searchRef.current?.focus()
      } else if (event.key === "Escape" && hasActiveFilters(latest.current)) {
        event.preventDefault()
        clearAll()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
    }
  })

  const onSearch = (value: string) => {
    setQuery(value)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      apply({ query: value.trim() })
    }, SEARCH_DEBOUNCE_MS)
  }

  return (
    <form
      role="search"
      aria-label="Filter jobs"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        clearTimeout(searchTimer.current)
        apply({ query: query.trim() })
      }}
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-2 transition-opacity",
        pending && "opacity-80",
      )}
    >
      <span
        className={cn(
          CONTROL,
          "relative inline-flex min-w-0 flex-1 items-center md:w-60 md:flex-none",
        )}
      >
        <label htmlFor={searchId} className="sr-only">
          Search
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint"
        />
        <input
          ref={searchRef}
          id={searchId}
          type="search"
          aria-keyshortcuts="/"
          value={query}
          onChange={(e) => {
            onSearch(e.target.value)
          }}
          placeholder="Title, #issue or author"
          maxLength={100}
          className="h-full w-full rounded-full bg-transparent pr-9 pl-9 outline-none placeholder:text-text-faint [&::-webkit-search-cancel-button]:hidden"
        />
        <Kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 pointer-coarse:hidden">
          /
        </Kbd>
      </span>
      <button
        type="button"
        aria-expanded={moreOpen}
        aria-controls={moreId}
        onClick={() => {
          setMoreOpen((open) => !open)
        }}
        className={cn(
          CONTROL,
          "inline-flex shrink-0 items-center gap-2 px-3 font-medium md:hidden",
        )}
      >
        <SlidersHorizontal aria-hidden className="size-4 text-text-muted" />
        Filters
        {activeCount > 0 ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-text px-1 font-mono text-caption text-bg tabular-nums">
            {activeCount}
            <span className="sr-only"> active</span>
          </span>
        ) : null}
      </button>
      <div
        id={moreId}
        className={cn(
          "w-full flex-wrap items-center gap-2 md:contents",
          moreOpen ? "flex" : "hidden",
        )}
      >
        <FilterChip
          label="Risk"
          value={filters.risk ?? ""}
          onClear={() => {
            apply({ risk: null })
          }}
          onChange={(e) => {
            apply({ risk: RISK_LEVELS.find((r) => r === e.target.value) ?? null })
          }}
        >
          <option value="">Any</option>
          {RISK_LEVELS.map((r) => (
            <option key={r} value={r}>
              {r[0]?.toUpperCase()}
              {r.slice(1)}
            </option>
          ))}
        </FilterChip>
        <FilterChip
          label="Surface"
          value={filters.surface ?? ""}
          onClear={() => {
            apply({ surface: null })
          }}
          onChange={(e) => {
            apply({ surface: SURFACES.find((s) => s === e.target.value) ?? null })
          }}
        >
          <option value="">Any</option>
          <option value="ui">UI</option>
          <option value="security">Security</option>
        </FilterChip>
        <FilterChip
          label="Outcome"
          value={filters.outcome ?? ""}
          onClear={() => {
            apply({ outcome: null })
          }}
          onChange={(e) => {
            apply({ outcome: OUTCOMES.find((o) => o === e.target.value) ?? null })
          }}
        >
          <option value="">Any</option>
          {OUTCOMES.map((o) => (
            <option key={o} value={o}>
              {OUTCOME_LABEL[o]}
            </option>
          ))}
        </FilterChip>
        <button
          type="button"
          role="switch"
          aria-checked={showingSamples}
          onClick={() => {
            apply({ samples: !showingSamples })
          }}
          className={cn(
            CONTROL,
            "inline-flex items-center gap-2 px-3 text-text-muted hover:text-text",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "flex h-4 w-7 items-center rounded-full border-2 border-transparent transition-colors",
              showingSamples ? "bg-text-muted" : "bg-white/10",
            )}
          >
            <span
              className={cn(
                "size-3 rounded-full bg-bg transition-transform motion-reduce:transition-none",
                showingSamples && "translate-x-3",
              )}
            />
          </span>
          Show sample jobs
        </button>
        {hasActiveFilters(filters) ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-keyshortcuts="Escape"
            onClick={clearAll}
          >
            <X aria-hidden />
            Clear filters
          </Button>
        ) : null}
      </div>
    </form>
  )
}
