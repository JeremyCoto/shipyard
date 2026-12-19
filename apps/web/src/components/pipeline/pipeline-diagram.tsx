"use client"

import { ChevronUp, RotateCcw } from "lucide-react"
import type { KeyboardEvent } from "react"
import { edgeMask, useScrollEdges } from "@/hooks/use-scroll-edges"
import { cn } from "@/lib/utils"
import { PIPELINE_NODES, type PipelineNodeId, type PipelineState } from "@/lib/pipeline"
import { PipelineNode } from "./pipeline-node"
import { usePipelineScroll } from "./pipeline-scroll"

interface PipelineDiagramProps {
  state: PipelineState
  maxRounds: number
  selected?: PipelineNodeId | null
  /** Clicking a node toggles it as a filter; omit to render a read-only diagram. */
  onSelect?: (id: PipelineNodeId | null) => void
  /** The node a click would select, as soon as the visitor points at it. */
  onIntent?: (id: PipelineNodeId | null) => void
  /** The node under the pointer or focus, and null once it leaves. */
  onHover?: (id: PipelineNodeId | null) => void
  /**
   * How a narrow container lays the stages out: a two-column grid that also shows the rework
   * loop, or one row that scrolls sideways when the jobs below matter more (the board).
   */
  narrow?: "grid" | "strip"
  className?: string
}

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"])
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"])

/** Arrow keys move between the nodes of whichever layout is visible. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = NEXT_KEYS.has(event.key) ? 1 : PREV_KEYS.has(event.key) ? -1 : 0
  if (step === 0) return
  const nodes = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-pipeline-node]"),
  ].filter((n) => n.offsetParent !== null)
  const index = nodes.indexOf(document.activeElement as HTMLButtonElement)
  if (index === -1) return
  event.preventDefault()
  nodes[(index + step + nodes.length) % nodes.length]?.focus()
}

export function PipelineDiagram({
  state,
  maxRounds,
  selected = null,
  onSelect,
  onIntent,
  onHover,
  narrow = "grid",
  className,
}: PipelineDiagramProps) {
  const node = (id: PipelineNodeId, compact = false) => {
    const meta = PIPELINE_NODES.find((n) => n.id === id)
    if (!meta) return null
    return (
      <PipelineNode
        label={meta.label}
        hint={meta.hint}
        state={state.nodes[id]}
        selected={selected === id}
        {...(onSelect
          ? {
              onSelect: () => {
                onSelect(selected === id ? null : id)
              },
            }
          : {})}
        {...(onIntent || onHover
          ? {
              onIntent: () => {
                onIntent?.(selected === id ? null : id)
                onHover?.(id)
              },
            }
          : {})}
        {...(onHover
          ? {
              onLeave: () => {
                onHover(null)
              },
            }
          : {})}
        {...(id === "review" ? { reviewers: state.reviewers } : {})}
        compact={compact}
      />
    )
  }
  const loopLabel = `back to Builder on a fail or changes · up to ${String(maxRounds)} rounds`
  // A section header may own the arrows; on its own the line still scrolls by touch or wheel.
  const own = useScrollEdges<HTMLDivElement>()
  const { ref: scrollerRef, edges } = usePipelineScroll() ?? own

  return (
    <div
      role="group"
      aria-label="Factory pipeline"
      onKeyDown={moveFocus}
      className={cn("@container", className)}
    >
      {/* Medium and wide containers: the line runs left to right with the rework loop
          underneath. When it does not fit, it scrolls sideways instead of squeezing. */}
      <div className="hidden @min-[40rem]:block">
        <div
          ref={scrollerRef}
          className="-my-3 overflow-x-auto overscroll-x-contain px-1 py-3"
          style={{ maskImage: edgeMask(edges, 32), WebkitMaskImage: edgeMask(edges, 32) }}
        >
          <div className="min-w-[69rem]">
            <div className="grid grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.1fr)] items-center gap-x-4">
              {(["intake", "spec", "build", "gate", "review"] as const).map((id) => (
                <div key={id} className="relative">
                  {node(id)}
                  <Connector />
                </div>
              ))}
              <div className="relative">
                {node("approve")}
                <Fork />
              </div>
              <div className="flex flex-col gap-3">
                {node("merge")}
                {node("needs_human")}
              </div>
            </div>
            <div
              aria-hidden
              className="grid grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.1fr)] gap-x-4"
            >
              <div className="relative col-start-3 col-end-6 h-12">
                <div className="absolute inset-y-0 right-[calc((100%-2rem)/6)] left-[calc((100%-2rem)/6)] rounded-b-xl border-x border-b border-dashed border-warning/60" />
                <div className="absolute top-0 left-1/2 h-full border-l border-dashed border-warning/60" />
                <ChevronUp className="absolute -top-2 left-[calc((100%-2rem)/6)] size-4 -translate-x-1/2 text-warning" />
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 bg-bg px-2 font-mono text-caption whitespace-nowrap text-warning">
                  {loopLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Narrow containers: the same stages in reading order, two to a row, so the jobs below
          stay on the first screen of a phone. */}
      {narrow === "strip" ? (
        <ol className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto overscroll-x-contain px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 @min-[40rem]:hidden">
          {PIPELINE_NODES.map((meta) => (
            <li key={meta.id} className="shrink-0 snap-start">
              {node(meta.id, true)}
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex flex-col gap-3 @min-[40rem]:hidden">
          <ol className="grid grid-cols-2 gap-2">
            {PIPELINE_NODES.map((meta) => (
              <li key={meta.id} className="min-w-0">
                {node(meta.id, true)}
              </li>
            ))}
          </ol>
          <p className="flex items-center gap-2 font-mono text-caption text-warning">
            <RotateCcw aria-hidden className="size-3 shrink-0" />
            {loopLabel}
          </p>
        </div>
      )}
    </div>
  )
}

function Connector() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 8"
      className="absolute top-1/2 -right-4 h-2 w-4 -translate-y-1/2 text-border-strong"
    >
      <path d="M1 4h13m-3-3 3 3-3 3" fill="none" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  )
}

function Fork() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 72"
      preserveAspectRatio="none"
      className={cn("absolute top-1/2 -right-4 h-[4.5rem] w-4 -translate-y-1/2 text-border-strong")}
    >
      <path
        d="M0 36h8c4 0 4-28 8-28h6M8 36c4 0 4 28 8 28h6"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
