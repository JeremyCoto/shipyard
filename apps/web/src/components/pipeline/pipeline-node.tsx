"use client"

import { REVIEWER_KINDS, type ReviewerKind } from "@shipyard/core"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useId } from "react"
import { cn } from "@/lib/utils"
import type { PipelineNodeState } from "@/lib/pipeline"
import { StatusGlyph } from "@/components/job/status-glyph"
import { Hint } from "@/components/ui/hint"
import { CHECK_LABEL, TONE_TEXT } from "@/lib/stages"
import type { StageTone } from "@/lib/view-models"

// Opaque fills: the nodes sit on the dotted canvas, and no texture may show through text.
const NODE_TONE: Record<StageTone, string> = {
  idle: "border-border-strong bg-raised text-text-muted",
  running:
    "border-active/60 bg-[color-mix(in_srgb,var(--active)_12%,var(--raised))] text-text shadow-[0_0_20px_-8px_var(--active)]",
  pass: "border-success/50 bg-[color-mix(in_srgb,var(--success)_10%,var(--raised))] text-text",
  changes: "border-warning/50 bg-[color-mix(in_srgb,var(--warning)_10%,var(--raised))] text-text",
  human:
    "border-danger/60 bg-[color-mix(in_srgb,var(--danger)_12%,var(--raised))] text-text shadow-[0_0_20px_-10px_var(--danger)]",
  merged: "border-merged/50 bg-[color-mix(in_srgb,var(--merged)_10%,var(--raised))] text-text",
  rejected: "border-border-strong bg-raised text-text-muted",
}

const TONE_WORD: Record<StageTone, string> = {
  idle: "idle",
  running: "active",
  pass: "passed",
  changes: "changes requested",
  human: "waiting for a person",
  merged: "merged",
  rejected: "rejected",
}

interface PipelineNodeProps {
  label: string
  hint: string
  state: PipelineNodeState
  selected: boolean
  onSelect?: () => void
  /** Called when the visitor points at or focuses the node, before any click. */
  onIntent?: () => void
  /** Called when the pointer or the focus leaves the node. */
  onLeave?: () => void
  reviewers?: Record<ReviewerKind, StageTone>
  /** One line, for the stacked phone layout: the reviewer chips are only read aloud. */
  compact?: boolean
  className?: string
}

export function PipelineNode({
  label,
  hint,
  state,
  selected,
  onSelect,
  onIntent,
  onLeave,
  reviewers,
  compact = false,
  className,
}: PipelineNodeProps) {
  const reduce = useReducedMotion()
  const descriptionId = useId()
  const reviewerText = reviewers
    ? ` Reviewers: ${REVIEWER_KINDS.map((k) => `${CHECK_LABEL[k]} ${TONE_WORD[reviewers[k]]}`).join(", ")}.`
    : ""

  return (
    <Hint label={hint}>
      <button
        type="button"
        data-pipeline-node
        aria-pressed={onSelect ? selected : undefined}
        aria-describedby={descriptionId}
        onClick={onSelect}
        onPointerEnter={onIntent}
        onFocus={onIntent}
        onPointerLeave={onLeave}
        onBlur={onLeave}
        className={cn(
          "relative flex touch-target w-full flex-col gap-2 rounded-lg border px-3 text-left transition-[background-color,border-color,box-shadow] duration-200",
          compact ? "min-h-11 justify-center py-2" : "py-3",
          "hover:border-text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          NODE_TONE[state.tone],
          selected && "ring-2 ring-active ring-offset-2 ring-offset-bg",
          className,
        )}
      >
        <span className="flex items-center gap-2">
          <span aria-hidden className="relative flex size-2.5 items-center justify-center">
            {state.tone === "running" && (
              <span className="absolute inset-0 animate-ping rounded-full bg-active opacity-60 motion-reduce:hidden" />
            )}
            <StatusGlyph
              tone={state.tone}
              className={cn("relative size-2.5", TONE_TEXT[state.tone])}
            />
          </span>
          <span
            className={cn(
              "text-footnote font-semibold",
              // Two to a row on a phone: a long name wraps rather than losing its end.
              compact ? "leading-tight text-balance" : "truncate whitespace-nowrap",
            )}
          >
            {label}
          </span>
          {/* Animates when the count changes, never on the first paint. */}
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={state.count}
              initial={reduce ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className="ml-auto shrink-0 rounded-full bg-bg/60 px-2 font-mono text-caption text-text-muted tabular-nums"
            >
              {state.count}
              <span className="sr-only">
                {state.count === 1 ? " job" : " jobs"}, {TONE_WORD[state.tone]}
              </span>
            </motion.span>
          </AnimatePresence>
        </span>
        <span id={descriptionId} className="sr-only">
          {hint}
          {reviewerText}
        </span>
        {reviewers && !compact && (
          <span aria-hidden className="flex flex-wrap gap-1">
            {REVIEWER_KINDS.map((kind) => (
              <span
                key={kind}
                className="inline-flex items-center gap-1 rounded bg-bg/50 px-1 font-mono text-caption text-text-muted"
              >
                <StatusGlyph
                  tone={reviewers[kind]}
                  className={cn("size-2.5", TONE_TEXT[reviewers[kind]])}
                />
                {CHECK_LABEL[kind].toLowerCase()}
              </span>
            ))}
          </span>
        )}
      </button>
    </Hint>
  )
}
