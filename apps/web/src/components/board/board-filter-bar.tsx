"use client"

import { RISK_LEVELS, SURFACES } from "@shipyard/core"
import { Search, X } from "lucide-react"
import type { Route } from "next"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react"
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

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-2xs font-medium text-text-muted">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

const SELECT =
  "h-9 rounded-md border bg-raised px-2.5 text-sm text-text outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function BoardFilterBar({ filters, showingSamples }: BoardFilterBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState(filters.query)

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
        "flex flex-wrap items-end gap-3 rounded-xl border bg-surface p-3 shadow-raised sm:p-4",
        pending && "opacity-80",
      )}
    >
      <Field label="Search">
        {(id) => (
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-faint"
            />
            <input
              id={id}
              type="search"
              value={query}
              onChange={(e) => {
                onSearch(e.target.value)
              }}
              placeholder="Title, #issue or author"
              maxLength={100}
              className={cn(SELECT, "w-56 pl-8 placeholder:text-text-faint")}
            />
          </div>
        )}
      </Field>
      <Field label="Risk">
        {(id) => (
          <select
            id={id}
            className={SELECT}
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
          </select>
        )}
      </Field>
      <Field label="Surface">
        {(id) => (
          <select
            id={id}
            className={SELECT}
            value={filters.surface ?? ""}
            onChange={(e) => {
              apply({ ...filters, surface: SURFACES.find((s) => s === e.target.value) ?? null })
            }}
          >
            <option value="">Any</option>
            <option value="ui">UI</option>
            <option value="security">Security</option>
          </select>
        )}
      </Field>
      <Field label="Outcome">
        {(id) => (
          <select
            id={id}
            className={SELECT}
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
          </select>
        )}
      </Field>
      <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-1 text-sm text-text-muted">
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
          className="h-9"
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
