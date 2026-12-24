"use client"

import type { Route } from "next"
import { LayoutGroup, motion, useReducedMotion } from "motion/react"
import { IntentLink } from "@/components/layout/intent-link"
import { StatusGlyph } from "@/components/job/status-glyph"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { LINE_NODES, lineStatusText, type LineNodeId, type LineStatus } from "@/lib/overview-line"
import { TONE_TEXT } from "@/lib/stages"
import { cn } from "@/lib/utils"
import type { StageTone } from "@/lib/view-models"

/** A job on the line, with its tooltip text worked out on the server (no clock in the client). */
export interface LineDotView {
  id: string
  slug: string
  node: LineNodeId
  queued: boolean
  /** "#1 Add a reset button… · Intake · 36s" */
  label: string
  issueNumber: number
  title: string
  /** "Review", or "Queued" while it waits for a slot. */
  stageLabel: string
  /** "for 36s": how long it has been at this stop. */
  time: string
}

/** A job that has left the line, listed under the jobs still on it. */
export interface LineResultView {
  id: string
  slug: string
  tone: StageTone
  issueNumber: number
  title: string
  /** "Merged"; with the time it is kept whole, only the title gives way. */
  stageLabel: string
  /** "1h 06m ago" */
  time: string
}

interface LastMoveView {
  issueNumber: number
  slug: string
  title: string
  stageLabel: string
  tone: StageTone
  ago: string
}

interface PipelineLineProps {
  dots: readonly LineDotView[]
  counts: Record<LineNodeId, number>
  /** Working and queued, from the same summary as the "In flight" metric. */
  status: LineStatus
  lastMove: LastMoveView | null
  sample: boolean
  /** The results before the last move, shown while nothing is in flight. */
  earlier: readonly LineResultView[]
}

/** Dots side by side above one stop before the rest fold into "+N". */
const MAX_STACK = 2
// The board groups "merging" under Approve, so the Merge node opens that column.
const BOARD_COLUMN: Record<LineNodeId, string> = {
  intake: "intake",
  spec: "spec",
  build: "build",
  gate: "gate",
  review: "review",
  approve: "approve",
  merge: "approve",
}
const boardHref = (node: LineNodeId) => `/board?column=${BOARD_COLUMN[node]}` as Route
const EMPTY_TEXT = "No jobs in flight · Label an issue with factory to start"

/**
 * The factory as one line: seven stops, and a dot for every job in flight sitting on its stage.
 * When Realtime moves a job, the page re-renders and the dot slides to its next stop.
 */
export function PipelineLine({
  dots,
  counts,
  status,
  lastMove,
  sample,
  earlier,
}: PipelineLineProps) {
  const empty = status.working === 0 && status.queued === 0
  return (
    <section
      aria-labelledby="line-title"
      data-tour="pipeline"
      className="flex flex-col gap-4 @4xl:h-full"
    >
      <header className="flex h-6 items-center justify-between gap-4">
        <h2 id="line-title" className="text-label font-medium text-text">
          The line
        </h2>
        <p data-line-status className="font-mono text-caption text-text-muted tabular-nums">
          {sample ? "Sample data · " : ""}
          {lineStatusText(status)}
        </p>
      </header>
      <div className="flex flex-col gap-3">
        <LineTrack dots={dots} />
        <LineList counts={counts} />
        {empty ? <p className="text-footnote text-text-muted">{EMPTY_TEXT}</p> : null}
        <LineLegend />
      </div>
      {/* The job in "Last move" is listed there, never twice on the same screen. */}
      <OnTheLine dots={dots.filter((dot) => dot.slug !== lastMove?.slug)} />
      <EarlierResults results={earlier} />
      {/* Pinned to the bottom, so beside the statement it lines up with the buttons. */}
      <div className="mt-auto">
        <LastMove move={lastMove} />
      </div>
    </section>
  )
}

/** At most this many jobs are listed by name; the rest are counted and live on the board. */
const LISTED = 3

/** The jobs on the line right now, by name: where each one is and for how long. */
function OnTheLine({ dots }: { dots: readonly LineDotView[] }) {
  if (dots.length === 0) return null
  const listed = dots.slice(0, LISTED)
  const more = dots.length - listed.length
  return (
    <ul aria-label="Jobs on the line now" className="hidden flex-col border-t @md:flex">
      {listed.map((dot) => (
        <li key={dot.id}>
          <LineRow
            slug={dot.slug}
            tone={dot.queued ? "idle" : "running"}
            glyphClass="text-active"
            issueNumber={dot.issueNumber}
            title={dot.title}
            stageLabel={dot.stageLabel}
            time={dot.time}
          />
        </li>
      ))}
      {more > 0 ? (
        <li className="flex h-9 items-center text-footnote text-text-muted">
          {`+${String(more)} more on the board`}
        </li>
      ) : null}
    </ul>
  )
}

interface LineRowProps {
  slug: string
  tone: StageTone
  glyphClass: string
  issueNumber: number
  title: string
  stageLabel: string
  time: string
}

/** One job as a row: mark, number and title, then its stage and time kept whole on the right. */
function LineRow({ slug, tone, glyphClass, issueNumber, title, stageLabel, time }: LineRowProps) {
  return (
    <IntentLink
      href={`/jobs/${slug}` as Route}
      className="flex h-9 items-center gap-3 rounded-sm text-footnote text-text-muted transition-colors hover:text-text"
    >
      <StatusGlyph tone={tone} className={glyphClass} />
      <span className="min-w-0 truncate">
        <span className="font-mono">#{issueNumber}</span> {title}
      </span>
      <span className="ml-auto shrink-0 pl-2">{stageLabel}</span>
      <span data-volatile className="shrink-0 font-mono tabular-nums">
        {time}
      </span>
    </IntentLink>
  )
}

/**
 * What the line finished before its last move, under the jobs in flight. Beside the statement
 * this block takes exactly the height the statement leaves over and shows as many whole rows as
 * fit there (see .line-earlier in globals.css), so both columns end together. The jobs in flight
 * above it always show; only these earlier rows give way.
 */
function EarlierResults({ results }: { results: readonly LineResultView[] }) {
  if (results.length === 0) return null
  return (
    <div className="line-earlier-box hidden @md:block @4xl:min-h-0 @4xl:flex-1">
      <ul aria-label="Earlier results" className="line-earlier">
        {results.map((result) => (
          <li key={result.id}>
            <LineRow
              slug={result.slug}
              tone={result.tone}
              glyphClass={TONE_TEXT[result.tone]}
              issueNumber={result.issueNumber}
              title={result.title}
              stageLabel={result.stageLabel}
              time={result.time}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

const LEGEND: readonly { tone: StageTone; label: string }[] = [
  { tone: "running", label: "Working" },
  { tone: "idle", label: "Queued" },
  { tone: "merged", label: "Done" },
  { tone: "rejected", label: "Failed or closed" },
]

/** What each mark means, the same marks the board and the job pages use. */
function LineLegend() {
  return (
    <ul
      aria-label="How to read the marks"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 text-footnote text-text-muted"
    >
      {LEGEND.map(({ tone, label }) => (
        <li key={tone} className="flex items-center gap-2">
          <StatusGlyph tone={tone} className={tone === "idle" ? "text-active" : TONE_TEXT[tone]} />
          {label}
        </li>
      ))}
    </ul>
  )
}

/** Wide screens: a hairline with seven stops and the dots riding on it. */
function LineTrack({ dots }: { dots: readonly LineDotView[] }) {
  const reduce = useReducedMotion()
  return (
    <LayoutGroup>
      <ol className="relative hidden h-20 grid-cols-7 @md:grid">
        {/* Runs from the first stop's centre to the last one's: half a column in from each side. */}
        <span
          aria-hidden
          className="absolute inset-x-[calc(100%/14)] top-[2.3125rem] h-px bg-(--hairline-strong)"
        />
        {LINE_NODES.map((node) => {
          const here = dots.filter((dot) => dot.node === node.id)
          const shown = here.slice(0, MAX_STACK)
          const hidden = here.length - shown.length
          return (
            <li key={node.id} className="relative flex flex-col items-center">
              {here.length > 0 ? (
                <ul className="flex h-6 items-center justify-center">
                  {shown.map((dot) => (
                    <li key={dot.id} data-line-dot={dot.slug} data-node={node.id}>
                      <Dot dot={dot} reduce={reduce === true} />
                    </li>
                  ))}
                  {hidden > 0 ? (
                    <li className="pl-1 font-mono text-caption text-text-muted tabular-nums">
                      +{hidden}
                      <span className="sr-only"> more</span>
                    </li>
                  ) : null}
                </ul>
              ) : (
                <span aria-hidden className="h-6" />
              )}
              <IntentLink
                href={boardHref(node.id)}
                aria-label={`${node.label}: ${String(here.length)} ${here.length === 1 ? "job" : "jobs"}. Open it on the board`}
                className="group flex flex-col items-center gap-2 rounded-md px-1 pt-2 outline-offset-2"
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-2.5 rounded-full border bg-bg transition-colors duration-150",
                    here.length > 0
                      ? "border-active bg-active"
                      : "border-text-faint group-hover:border-text-muted",
                  )}
                />
                <span className="text-footnote whitespace-nowrap text-text-muted transition-colors duration-150 group-hover:text-text">
                  {node.label}
                </span>
              </IntentLink>
            </li>
          )
        })}
      </ol>
    </LayoutGroup>
  )
}

/** One job: an 8px mark inside a 24px target, a ring while it waits for a free slot. */
function Dot({ dot, reduce }: { dot: LineDotView; reduce: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <IntentLink
          href={`/jobs/${dot.slug}` as Route}
          aria-label={dot.label}
          className="flex size-6 items-center justify-center rounded-full"
        >
          <motion.span
            layoutId={`line-dot-${dot.id}`}
            transition={reduce ? { duration: 0 } : { type: "spring", duration: 0.4, bounce: 0.15 }}
            className={cn(
              "block size-2 rounded-full",
              dot.queued ? "border border-active" : "bg-active motion-safe:animate-pulse-soft",
            )}
          />
        </IntentLink>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>
        {dot.label}
      </TooltipContent>
    </Tooltip>
  )
}

/** Phones: the same seven stops as rows, glyph, stage and count; never vertical text. */
function LineList({ counts }: { counts: Record<LineNodeId, number> }) {
  return (
    <ol className="divide-y border-y @md:hidden">
      {LINE_NODES.map((node) => {
        const count = counts[node.id]
        return (
          <li key={node.id}>
            <IntentLink
              href={boardHref(node.id)}
              className="flex min-h-11 items-center gap-3 -outline-offset-2 transition-colors hover:bg-white/[0.03]"
            >
              <StatusGlyph
                tone={count > 0 ? "running" : "idle"}
                className={count > 0 ? "text-active" : "text-text-faint"}
              />
              <span className={cn("text-label", count > 0 ? "text-text" : "text-text-muted")}>
                {node.label}
              </span>
              <span className="ml-auto font-mono text-footnote text-text-muted tabular-nums">
                {count}
                <span className="sr-only">{count === 1 ? " job" : " jobs"}</span>
              </span>
            </IntentLink>
          </li>
        )
      })}
    </ol>
  )
}

/** The last thing that moved, in one row; read aloud when it changes. */
function LastMove({ move }: { move: LastMoveView | null }) {
  return (
    <div aria-live="polite" className="flex min-h-11 items-center gap-3 border-t text-footnote">
      <span className="shrink-0 text-text-muted">Last move</span>
      {move ? (
        <IntentLink
          href={`/jobs/${move.slug}` as Route}
          className="group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-sm"
        >
          <span className="shrink-0 font-mono text-text-muted">#{move.issueNumber}</span>
          <span className="min-w-0 truncate text-text group-hover:underline group-hover:decoration-(--hairline-strong) group-hover:underline-offset-2">
            {move.title}
          </span>
          <span
            className={cn(
              "flex shrink-0 items-center gap-2",
              move.tone === "human" ? "text-danger" : "text-text-muted",
            )}
          >
            <StatusGlyph tone={move.tone} className={TONE_TEXT[move.tone]} />
            {move.stageLabel}
          </span>
          <span data-volatile className="ml-auto shrink-0 font-mono text-text-muted tabular-nums">
            {move.ago}
          </span>
        </IntentLink>
      ) : (
        <span className="text-text-muted">Nothing has moved yet</span>
      )}
    </div>
  )
}
