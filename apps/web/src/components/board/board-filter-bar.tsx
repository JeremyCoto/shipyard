"use client"

import { RISK_LEVELS, SURFACES } from "@shipyard/core"
import { ChevronDown, Search, X } from "lucide-react"
import type { Route } from "next"
import { usePathname, useRouter } from "next/navigation"
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react"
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

interface FieldProps {
  label: string
  className?: string
  children: (id: string) => ReactNode
}

function Field({ label, className, children }: FieldProps) {
  const id = useId()
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-footnote font-medium text-text-muted">
        {label}
      </label>
      {children(id)}
    </div>
  )
}

const SELECT =
  "touch-target h-9 rounded-lg border border-(--hairline-strong) bg-white/[0.03] px-3 text-label text-text transition-colors hover:bg-white/[0.06]"

/**
 * A native select drawn by us: WebKit ignores the height of a select that keeps its native
 * appearance, which would leave it under the 44 px touch target and unlike every other engine.
 */
function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative inline-flex">
      <select {...props} className={cn(SELECT, "appearance-none pr-9", className)} />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-text-faint"
      />
    </span>
  )
}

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
        "flex flex-wrap items-end gap-4 rounded-2xl border bg-surface p-4 shadow-panel sm:p-5",
        pending && "opacity-80",
      )}
    >
      <Field label="Search" className="w-full sm:w-auto">
        {(id) => (
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint"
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
              className={cn(SELECT, "w-full pl-9 placeholder:text-text-faint sm:w-64")}
            />
          </div>
        )}
      </Field>
      <Field label="Risk">
        {(id) => (
          <Select
            id={id}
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
          </Select>
        )}
      </Field>
      <Field label="Surface">
        {(id) => (
          <Select
            id={id}
            value={filters.surface ?? ""}
            onChange={(e) => {
              apply({ ...filters, surface: SURFACES.find((s) => s === e.target.value) ?? null })
            }}
          >
            <option value="">Any</option>
            <option value="ui">UI</option>
            <option value="security">Security</option>
          </Select>
        )}
      </Field>
      <Field label="Outcome">
        {(id) => (
          <Select
            id={id}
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
          </Select>
        )}
      </Field>
      <label className="flex h-9 touch-target cursor-pointer items-center gap-2 rounded-lg px-2 text-label text-text-muted transition-colors hover:text-text">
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
