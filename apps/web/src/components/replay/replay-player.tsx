"use client"

import { FileText, Pause, Play, RotateCcw } from "lucide-react"
import { motion, MotionConfig } from "motion/react"
import { useEffect, useId, useState, type ReactNode } from "react"
import { JobCard } from "@/components/job/job-card"
import { Timeline } from "@/components/job/timeline"
import { Section } from "@/components/layout/section"
import { PipelineDiagram } from "@/components/pipeline/pipeline-diagram"
import {
  PipelineScrollButtons,
  PipelineScrollProvider,
} from "@/components/pipeline/pipeline-scroll"
import { Button } from "@/components/ui/button"
import { pipelineState } from "@/lib/pipeline"
import {
  cardAt,
  SPEEDS,
  stepDelayMs,
  visibleCount,
  type ReplayFrame,
  type ReplayRun,
  type Speed,
} from "@/lib/replay"
import { Kbd } from "@/components/ui/kbd"
import { canUsePageShortcut } from "@/lib/keyboard"
import { cn } from "@/lib/utils"
import type { JobCardView } from "@/lib/view-models"

interface ReplayPlayerProps {
  base: JobCardView
  frames: readonly ReplayFrame[]
  runs: readonly ReplayRun[]
  routedReviewers: unknown
  maxRounds: number
  /** Server-rendered artifacts, in the order they were written. */
  artifacts: readonly { at: string; label: string; round: number; node: ReactNode }[]
  /** The step a shared link opens on. */
  initialIndex?: number
}

/** Plays a recorded job back step by step. Nothing calls a model: it is all stored data. */
export function ReplayPlayer({
  base,
  frames,
  runs,
  routedReviewers,
  maxRounds,
  artifacts,
  initialIndex = 0,
}: ReplayPlayerProps) {
  const [index, setIndex] = useState(initialIndex)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<Speed>(2)
  // Artifacts slide in as the replay writes them; the ones already written when the page
  // opens are simply there.
  const [firstShown] = useState(() => {
    const start = frames[initialIndex] ?? frames[0]
    return start
      ? visibleCount(
          artifacts.map((a) => a.at),
          start,
        )
      : 0
  })
  const sliderId = useId()
  const last = frames.length - 1
  const frame = frames[index] ?? frames[0]

  useEffect(() => {
    const current = frames[index]
    const next = frames[index + 1]
    if (!playing || !current || !next) return
    const timer = setTimeout(
      () => {
        setIndex(index + 1)
        if (index + 1 >= last) setPlaying(false)
      },
      stepDelayMs(current.at, next.at, speed),
    )
    return () => {
      clearTimeout(timer)
    }
  }, [playing, index, last, frames, speed])

  // The moment lives in the URL (?step=, from 1), so a link opens on the same step.
  useEffect(() => {
    if (playing) return
    const url = new URL(window.location.href)
    if (index === 0) url.searchParams.delete("step")
    else url.searchParams.set("step", String(index + 1))
    window.history.replaceState(window.history.state, "", url)
  }, [index, playing])

  const togglePlay = () => {
    if (index >= last) setIndex(0)
    setPlaying((p) => !p)
  }

  // Space plays and pauses; the arrows step back and forward. The slider keeps its own arrows,
  // and a focused button keeps its own Space.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !canUsePageShortcut(event)) return
      const onControl =
        event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement
      if (event.key === " " && !onControl) {
        event.preventDefault()
        togglePlay()
      } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault()
        setPlaying(false)
        setIndex((i) => Math.min(Math.max(i + (event.key === "ArrowRight" ? 1 : -1), 0), last))
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
    }
  })

  if (!frame) return null
  const card = cardAt(base, frame, runs, routedReviewers)
  const shown = visibleCount(
    artifacts.map((a) => a.at),
    frame,
  )
  const entries = frames.map((f) => f.entry)

  return (
    <MotionConfig reducedMotion="user">
      <PipelineScrollProvider>
        {/* The controls stay in reach while the artifacts below pile up. */}
        <div
          data-tour="replay-controls"
          className="sticky top-(--topbar-height) z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-bg gutter-x py-2"
        >
          <div className="flex items-center gap-2">
            <Button size="sm" aria-keyshortcuts="Space" onClick={togglePlay}>
              {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
              {playing ? "Pause" : index >= last ? "Play again" : "Play"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPlaying(false)
                setIndex(0)
              }}
            >
              <RotateCcw aria-hidden />
              Restart
            </Button>
          </div>
          <div className="order-last flex min-w-0 basis-full flex-col gap-1 md:order-none md:flex-1 md:basis-auto">
            <label htmlFor={sliderId} className="sr-only">
              Replay position
            </label>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={last}
              value={index}
              aria-valuetext={`Step ${String(index + 1)} of ${String(frames.length)}: ${frame.entry.title}`}
              onChange={(e) => {
                setPlaying(false)
                setIndex(Number(e.target.value))
              }}
              className="h-5 touch-target w-full accent-(--text)"
            />
            <p
              aria-live="polite"
              className="flex justify-between gap-4 font-mono text-caption text-text-muted"
            >
              <span className="truncate">
                Step {index + 1} of {frames.length} · {frame.entry.title}
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span
                  aria-hidden
                  className="hidden items-center gap-1 lg:flex pointer-coarse:hidden"
                >
                  <Kbd>space</Kbd>
                  <Kbd>←</Kbd>
                  <Kbd>→</Kbd>
                </span>
                <span className="tabular-nums">round {frame.round}</span>
              </span>
            </p>
          </div>
          <div
            role="group"
            aria-label="Playback speed"
            className="ml-auto flex gap-1 rounded-lg border bg-surface p-1 md:ml-0"
          >
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={speed === s}
                onClick={() => {
                  setSpeed(s)
                }}
                className={cn(
                  "touch-target rounded-md px-3 py-1 font-mono text-footnote text-text-muted transition-colors hover:text-text",
                  "aria-pressed:bg-text aria-pressed:text-bg",
                )}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <Section
          title="The line"
          titleId="replay-line"
          description="Where the job is at this step."
          actions={<PipelineScrollButtons />}
          canvas
        >
          <PipelineDiagram state={pipelineState([card])} maxRounds={maxRounds} />
        </Section>

        {/* From 1920px the rail widens so each timeline step reads on one line; its card stays
            under 400px. */}
        <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_22rem] min-[120rem]:grid-cols-[minmax(0,1fr)_28rem]">
          <Section
            title={
              <>
                Artifacts so far{" "}
                <span className="font-mono font-normal text-text-muted">({shown})</span>
              </>
            }
            titleId="replay-artifacts"
            description="The whole list is known; each one fills in the moment its agent wrote it."
            className="border-b lg:border-b-0"
          >
            {/* Everything the job will write is listed from the start; each one fills in when
                its agent writes it. */}
            <ol className="flex flex-col gap-3">
              {artifacts.map((a, i) =>
                i < shown ? (
                  <motion.li
                    key={`written-${String(i)}`}
                    initial={i >= firstShown ? { opacity: 0, y: 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                  >
                    {a.node}
                  </motion.li>
                ) : (
                  <li
                    key={`pending-${String(i)}`}
                    className="flex min-h-11 items-center gap-3 rounded-xl border border-dashed px-4 py-2 text-label text-text-faint"
                  >
                    <FileText aria-hidden className="size-4 shrink-0" />
                    <span className="sr-only">Still to come: </span>
                    <span className="font-medium">{a.label}</span>
                    <span className="font-mono text-caption">round {a.round}</span>
                  </li>
                ),
              )}
            </ol>
          </Section>
          {/* The rail stays in view while the artifacts scroll; its timeline scrolls inside it. */}
          <div className="lg:border-l">
            <div className="flex flex-col lg:sticky lg:top-(--topbar-height) lg:max-h-[calc(100dvh-var(--topbar-height))] lg:[scrollbar-width:thin] lg:overflow-y-auto">
              <Section
                title="The card at this step"
                titleId="replay-card"
                description="Elapsed time and cost as they were then."
              >
                <motion.div layout>
                  <JobCard job={card} now={new Date(frame.at)} />
                </motion.div>
              </Section>
              <Section title="Timeline" titleId="replay-timeline">
                <Timeline entries={entries} reached={index + 1} />
              </Section>
            </div>
          </div>
        </div>
      </PipelineScrollProvider>
    </MotionConfig>
  )
}
