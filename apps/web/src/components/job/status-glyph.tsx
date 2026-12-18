import { Check, RotateCcw, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { StageTone } from "@/lib/view-models"

/**
 * State by shape, never by hue: a pulsing dot while work runs, an empty ring while it waits, a
 * check when done, an x when it failed or was closed. The red is kept for a person blocking the line.
 */
export function StatusGlyph({ tone, className }: { tone: StageTone; className?: string }) {
  const box = cn("inline-flex size-3 shrink-0 items-center justify-center", className)
  switch (tone) {
    case "running":
      return (
        <span aria-hidden className={box}>
          <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse-soft" />
        </span>
      )
    case "idle":
      return (
        <span aria-hidden className={box}>
          <span className="size-2 rounded-full border border-current" />
        </span>
      )
    case "human":
      return (
        <span aria-hidden className={box}>
          <span className="size-1.5 rounded-full bg-current" />
        </span>
      )
    case "pass":
    case "merged":
      return <Check aria-hidden className={box} />
    case "changes":
      return <RotateCcw aria-hidden className={box} />
    case "rejected":
      return <X aria-hidden className={box} />
  }
}
