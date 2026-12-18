"use client"

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { ACTORS, BUILD_SEQUENCE } from "@/lib/architecture"
import { cn } from "@/lib/utils"

const STEP_MS = 2600

/** Section 5.3, one message at a time: who talks to whom while a build runs. */
export function SequenceWalkthrough() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const last = BUILD_SEQUENCE.length - 1
  const current = BUILD_SEQUENCE[step] ?? BUILD_SEQUENCE[0]

  useEffect(() => {
    if (!playing || step >= last) return
    const timer = setTimeout(() => {
      setStep(step + 1)
      if (step + 1 >= last) setPlaying(false)
    }, STEP_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [playing, step, last])

  if (!current) return null
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-4">
        <ul aria-label="Participants" className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {ACTORS.map((actor) => {
            const role = actor.id === current.from ? "from" : actor.id === current.to ? "to" : null
            return (
              <li
                key={actor.id}
                className={cn(
                  "rounded-lg border bg-raised px-2 py-3 text-center text-caption font-medium text-text-muted transition-colors",
                  role === "from" &&
                    "border-flow bg-[color-mix(in_srgb,var(--flow)_12%,var(--raised))] text-text",
                  role === "to" &&
                    "border-success bg-[color-mix(in_srgb,var(--success)_12%,var(--raised))] text-text",
                )}
              >
                {actor.label}
                {role ? (
                  <span className="sr-only">{role === "from" ? " (sends)" : " (receives)"}</span>
                ) : null}
              </li>
            )
          })}
        </ul>
        {/* Each new step eases in; the first one is simply there on load. */}
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            aria-live="polite"
            className="flex flex-col gap-2 rounded-xl border bg-surface p-4"
          >
            <p className="font-mono text-caption text-text-muted">
              Step {step + 1} of {BUILD_SEQUENCE.length} ·{" "}
              {ACTORS.find((a) => a.id === current.from)?.label} →{" "}
              {ACTORS.find((a) => a.id === current.to)?.label}
            </p>
            <h3 className="text-label font-semibold text-text">{current.title}</h3>
            <p className="text-label text-text-muted">{current.body}</p>
          </motion.div>
        </AnimatePresence>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={step === 0}
            onClick={() => {
              setPlaying(false)
              setStep((s) => Math.max(0, s - 1))
            }}
          >
            <ChevronLeft aria-hidden />
            Previous
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (step >= last) setStep(0)
              setPlaying((p) => !p)
            }}
          >
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={step >= last}
            onClick={() => {
              setPlaying(false)
              setStep((s) => Math.min(last, s + 1))
            }}
          >
            Next
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
    </MotionConfig>
  )
}
