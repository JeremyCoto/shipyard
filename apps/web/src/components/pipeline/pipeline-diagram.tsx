"use client"

import { ArrowDown, ChevronUp, RotateCcw } from "lucide-react"
import type { KeyboardEvent } from "react"
import { cn } from "@/lib/utils"
import { PIPELINE_NODES, type PipelineNodeId, type PipelineState } from "@/lib/pipeline"
import { PipelineNode } from "./pipeline-node"

interface PipelineDiagramProps {
  state: PipelineState
  maxRounds: number
  selected?: PipelineNodeId | null
  /** Clicking a node toggles it as a filter; omit to render a read-only diagram. */
  onSelect?: (id: PipelineNodeId | null) => void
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
  className,
}: PipelineDiagramProps) {
  const node = (id: PipelineNodeId, extra?: string) => {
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
        {...(id === "review" ? { reviewers: state.reviewers } : {})}
        {...(extra ? { className: extra } : {})}
      />
    )
  }
  const loopLabel = `fail / changes · max ${String(maxRounds)} rounds`

  return (
    <div role="group" aria-label="Factory pipeline" onKeyDown={moveFocus} className={className}>
      {/* Wide screens: the line runs left to right with the rework loop underneath. */}
      <div className="hidden lg:block">
        <div className="grid grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.15fr)] items-center gap-x-6">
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
          className="grid grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,1.15fr)] gap-x-6"
        >
          <div className="relative col-start-3 col-end-6 h-12">
            <div className="absolute inset-y-0 right-[calc((100%-3rem)/6)] left-[calc((100%-3rem)/6)] rounded-b-xl border-x border-b border-dashed border-warning/60" />
            <div className="absolute top-0 left-1/2 h-full border-l border-dashed border-warning/60" />
            <ChevronUp className="absolute -top-1.5 left-[calc((100%-3rem)/6)] size-4 -translate-x-1/2 text-warning" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 bg-bg px-2 font-mono text-2xs whitespace-nowrap text-warning">
              {loopLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Narrow screens: the same line, top to bottom. */}
      <ol className="flex flex-col items-stretch gap-1.5 lg:hidden">
        {(["intake", "spec", "build", "gate", "review", "approve"] as const).map((id) => (
          <li key={id} className="flex flex-col items-center gap-1.5">
            {node(id)}
            {id === "review" && (
              <p className="flex items-center gap-1.5 font-mono text-2xs text-warning">
                <RotateCcw aria-hidden className="size-3" />
                fail / changes → back to Builder · max {maxRounds} rounds
              </p>
            )}
            <ArrowDown aria-hidden className="size-4 text-text-muted" />
          </li>
        ))}
        <li className="grid grid-cols-2 gap-2">
          {node("merge")}
          {node("needs_human")}
        </li>
      </ol>
    </div>
  )
}

function Connector() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 8"
      className="absolute top-1/2 -right-6 h-2 w-6 -translate-y-1/2 text-border-strong"
    >
      <path d="M2 4h18m-3-3 3 3-3 3" fill="none" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  )
}

function Fork() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 72"
      preserveAspectRatio="none"
      className={cn("absolute top-1/2 -right-6 h-[4.5rem] w-6 -translate-y-1/2 text-border-strong")}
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
