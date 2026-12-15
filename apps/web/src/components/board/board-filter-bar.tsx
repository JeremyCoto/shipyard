"use client"

import { RISK_LEVELS, SURFACES } from "@shipyard/core"
import { ChevronDown, Search, X } from "lucide-react"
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
  "touch-target h-8 rounded-lg bg-white/[0.03] text-label text-text ring-1 ring-(--hairline-strong) transition-colors ring-inset hover:bg-white/[0.06] focus-within:ring-accent/60"

interface FilterSelectProps extends Omit<ComponentProps<"select">, "id"> {
  label: string
}

/**
 * A labelled select drawn by us: the label sits inside the control so the toolbar stays one
 * row. WebKit ignores the height of a select that keeps its native look, so the native
 * appearance is off and the chevron is ours.
 */
function FilterSelect({ label, className, ...props }: FilterSelectProps) {
  const id = useId()
  return (
    <span className={cn(CONTROL, "relative inline-flex items-center", className)}>
      <label htmlFor={id} className="cursor-pointer pr-1 pl-3 text-text-muted">
        {label}
      </label>
      <select
        id={id}
        {...props}
        className="h-full cursor-pointer appearance-none bg-transparent pr-8 pl-1 font-medium text-text outline-none"
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-text-faint"
      />
    </span>
  )
}

export function BoardFilterBar({ filters, showingSamples }: BoardFilterBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState(filters.query)
  const searchId = useId()

  const apply = (next: BoardFilters) => {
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
  const onSearch = (value: string) => {
    setQuery(value)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      apply({ ...filters, query: value.trim() })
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
        apply({ ...filters, query: query.trim() })
      }}
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-2 transition-opacity",
        pending && "opacity-80",
      )}
    >
      <span className={cn(CONTROL, "relative inline-flex w-full items-center sm:w-56")}>
        <label htmlFor={searchId} className="sr-only">
          Search
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint"
        />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => {
            onSearch(e.target.value)
          }}
          placeholder="Title, #issue or author"
          maxLength={100}
          className="h-full w-full rounded-lg bg-transparent pr-3 pl-9 outline-none placeholder:text-text-faint"
        />
      </span>
      <FilterSelect
        label="Risk"
        value={filters.risk ?? ""}
        onChange={(e) => {
          apply({ ...filters, risk: RISK_LEVELS.find((r) => r === e.target.value) ?? null })
        }}
      >
        <option value="">Any</option>
        {RISK_LEVELS.map((r) => (
          <option key={r} value={r}>
            {r[0]?.toUpperCase()}
            {r.slice(1)}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        label="Surface"
        value={filters.surface ?? ""}
        onChange={(e) => {
          apply({ ...filters, surface: SURFACES.find((s) => s === e.target.value) ?? null })
        }}
      >
        <option value="">Any</option>
        <option value="ui">UI</option>
        <option value="security">Security</option>
      </FilterSelect>
      <FilterSelect
        label="Outcome"
        value={filters.outcome ?? ""}
        onChange={(e) => {
          apply({ ...filters, outcome: OUTCOMES.find((o) => o === e.target.value) ?? null })
        }}
      >
        <option value="">Any</option>
        {OUTCOMES.map((o) => (
          <option key={o} value={o}>
            {OUTCOME_LABEL[o]}
          </option>
        ))}
      </FilterSelect>
      <label className="flex h-8 touch-target cursor-pointer items-center gap-2 rounded-lg px-2 text-label text-text-muted transition-colors hover:text-text">
        <input
          type="checkbox"
          checked={showingSamples}
          onChange={(e) => {
            apply({ ...filters, samples: e.target.checked })
          }}
          className="size-4 accent-accent"
        />
        Show sample jobs
      </label>
      {hasActiveFilters(filters) ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setQuery("")
            clearTimeout(searchTimer.current)
            apply({
              risk: null,
              surface: null,
              outcome: null,
              column: null,
              query: "",
              samples: filters.samples,
            })
          }}
        >
          <X aria-hidden />
          Clear filters
        </Button>
      ) : null}
    </form>
  )
}
