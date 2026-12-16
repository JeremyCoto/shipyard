"use client"

import type { Route } from "next"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import {
  columnToNode,
  nodeToColumn,
  parseBoardFilters,
  serializeBoardFilters,
} from "@/lib/board-filters"
import type { PipelineNodeId, PipelineState } from "@/lib/pipeline"
import { cn } from "@/lib/utils"
import { PipelineDiagram } from "./pipeline-diagram"

interface PipelineFilterProps {
  state: PipelineState
  maxRounds: number
  /** Current board query string; selecting a node keeps the other filters. */
  query?: string
  narrow?: "grid" | "strip"
  className?: string
}

/** The live diagram as a board filter: picking a node opens the board on that column. */
export function PipelineFilter({
  state,
  maxRounds,
  query = "",
  narrow = "grid",
  className,
}: PipelineFilterProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const filters = parseBoardFilters(Object.fromEntries(new URLSearchParams(query)))
  const hrefFor = (node: PipelineNodeId | null): Route => {
    const next = serializeBoardFilters({ ...filters, column: node ? nodeToColumn(node) : null })
    return next ? (`/board?${next}` as Route) : "/board"
  }
  return (
    <div
      aria-busy={pending}
      className={cn("transition-opacity", pending && "opacity-70", className)}
    >
      <PipelineDiagram
        state={state}
        maxRounds={maxRounds}
        selected={columnToNode(filters.column)}
        narrow={narrow}
        // Warm the filtered board the moment a node is pointed at, so the click opens it at once.
        onIntent={(node) => {
          router.prefetch(hrefFor(node), { kind: "full" })
        }}
        onSelect={(node) => {
          startTransition(() => {
            router.push(hrefFor(node), { scroll: false })
          })
        }}
      />
    </div>
  )
}
