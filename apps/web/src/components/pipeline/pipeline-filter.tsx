"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import {
  columnToNode,
  nodeToColumn,
  parseBoardFilters,
  serializeBoardFilters,
} from "@/lib/board-filters"
import type { PipelineState } from "@/lib/pipeline"
import { cn } from "@/lib/utils"
import { PipelineDiagram } from "./pipeline-diagram"

interface PipelineFilterProps {
  state: PipelineState
  maxRounds: number
  /** Current board query string; selecting a node keeps the other filters. */
  query?: string
  className?: string
}

/** The live diagram as a board filter: picking a node opens the board on that column. */
export function PipelineFilter({ state, maxRounds, query = "", className }: PipelineFilterProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const filters = parseBoardFilters(Object.fromEntries(new URLSearchParams(query)))
  return (
    <div
      aria-busy={pending}
      className={cn("transition-opacity", pending && "opacity-70", className)}
    >
      <PipelineDiagram
        state={state}
        maxRounds={maxRounds}
        selected={columnToNode(filters.column)}
        onSelect={(node) => {
          const next = serializeBoardFilters({
            ...filters,
            column: node ? nodeToColumn(node) : null,
          })
          startTransition(() => {
            router.push(next ? `/board?${next}` : "/board", { scroll: false })
          })
        }}
      />
    </div>
  )
}
