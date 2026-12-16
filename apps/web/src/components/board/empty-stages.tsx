"use client"

import type { Route } from "next"
import { IntentLink } from "@/components/layout/intent-link"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { serializeBoardFilters, type BoardFilters } from "@/lib/board-filters"
import { BOARD_COLUMNS, COLUMN_COPY, type BoardColumnId } from "@/lib/stages"

interface EmptyStagesProps {
  columns: readonly BoardColumnId[]
  filters: BoardFilters
}

/**
 * The stages with nothing in them, read left to right on one line instead of as narrow
 * columns. Each name opens the board on that stage and explains it in a tooltip.
 */
export function EmptyStages({ columns, filters }: EmptyStagesProps) {
  if (columns.length === 0) return null
  const labels = BOARD_COLUMNS.filter((c) => columns.includes(c.id))
  return (
    <div
      data-empty-stages
      className="flex flex-wrap items-center gap-x-1 text-footnote text-text-muted"
    >
      <span className="mr-1">Empty right now:</span>
      <ul className="contents">
        {labels.map((column, index) => {
          const query = serializeBoardFilters({ ...filters, column: column.id })
          return (
            <li key={column.id} className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <IntentLink
                    href={`/board?${query}` as Route}
                    aria-describedby={`empty-${column.id}-hint`}
                    className="inline-flex min-h-8 items-center rounded-sm px-1 font-medium text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none pointer-coarse:min-h-11"
                  >
                    {column.label}
                  </IntentLink>
                </TooltipTrigger>
                <TooltipContent>{COLUMN_COPY[column.id].hint}</TooltipContent>
              </Tooltip>
              {/* The dot trails its name, so a wrapped line never starts with one. */}
              {index < labels.length - 1 ? (
                <span aria-hidden className="text-text-faint">
                  ·
                </span>
              ) : null}
              <span id={`empty-${column.id}-hint`} className="sr-only">
                {COLUMN_COPY[column.id].summary}. {COLUMN_COPY[column.id].hint}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
