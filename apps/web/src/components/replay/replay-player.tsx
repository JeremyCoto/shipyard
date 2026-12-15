"use client"

import { Pause, Play, RotateCcw } from "lucide-react"
import { AnimatePresence, motion, MotionConfig } from "motion/react"
import { useEffect, useId, useState, type ReactNode } from "react"
import { JobCard } from "@/components/job/job-card"
import { Timeline } from "@/components/job/timeline"
import { PipelineDiagram } from "@/components/pipeline/pipeline-diagram"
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
import { cn } from "@/lib/utils"
import type { JobCardView } from "@/lib/view-models"

interface ReplayPlayerProps {
  base: JobCardView
  frames: readonly ReplayFrame[]
  runs: readonly ReplayRun[]
  routedReviewers: unknown
  maxRounds: number
  /** Server-rendered artifacts, in the order they were written. */
  artifacts: readonly { at: string; node: ReactNode }[]
}

/** Plays a recorded job back step by step. Nothing calls a model: it is all stored data. */
export function ReplayPlayer({
  base,
  frames,
  runs,
  routedReviewers,
  maxRounds,
  artifacts,
}: ReplayPlayerProps) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<Speed>(4)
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

  if (!frame) return null
  const card = cardAt(base, frame, runs, routedReviewers)
  const shown = visibleCount(
    artifacts.map((a) => a.at),
    frame,
  )
  const entries = frames.slice(0, index + 1).map((f) => f.entry)

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 rounded-xl border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                if (index >= last) setIndex(0)
                setPlaying((p) => !p)
              }}
            >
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
            <div
              role="group"
              aria-label="Playback speed"
              className="ml-auto flex gap-1 rounded-lg border bg-raised p-1"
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
                    "aria-pressed:bg-accent aria-pressed:text-bg",
                  )}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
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
            className="touch-target w-full accent-accent"
          />
          <p
            aria-live="polite"
            className="flex justify-between gap-4 font-mono text-caption text-text-muted"
          >
            <span>
              Step {index + 1} of {frames.length} · {frame.entry.title}
            </span>
            <span className="tabular-nums">round {frame.round}</span>
          </p>
        </div>

        <PipelineDiagram state={pipelineState([card])} maxRounds={maxRounds} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-labelledby="replay-artifacts" className="flex min-w-0 flex-col gap-3">
            <h2 id="replay-artifacts" className="text-headline font-semibold text-text">
              Artifacts so far{" "}
              <span className="font-mono text-label text-text-muted">({shown})</span>
            </h2>
            {shown === 0 ? (
              <p className="rounded-xl border border-dashed px-4 py-6 text-label text-text-muted">
                Agents write their first artifact once intake starts.
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                <AnimatePresence initial={false}>
                  {artifacts.slice(0, shown).map((a, i) => (
                    <motion.li
                      key={i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      {a.node}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ol>
            )}
          </section>
          <aside aria-labelledby="replay-card" className="flex flex-col gap-4">
            <h2 id="replay-card" className="text-headline font-semibold text-text">
              The card
            </h2>
            <motion.div layout>
              <JobCard job={card} now={new Date(frame.at)} />
            </motion.div>
            <h2 className="text-headline font-semibold text-text">Timeline</h2>
            <Timeline entries={entries} />
          </aside>
        </div>
      </div>
    </MotionConfig>
  )
}
