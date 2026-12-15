import { Check, type Circle, CircleDashed, LoaderCircle, RotateCcw, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { CHECK_LABEL, TONE_CLASS, VERDICT_TONE } from "@/lib/stages"
import type { ChipVerdict, RoundChip } from "@/lib/view-models"

const ICON = {
  pass: Check,
  fail: X,
  changes: RotateCcw,
  running: LoaderCircle,
  pending: CircleDashed,
} satisfies Record<ChipVerdict, typeof Circle>

const VERDICT_TEXT: Record<ChipVerdict, string> = {
  pass: "passed",
  fail: "failed",
  changes: "changes requested",
  running: "running",
  pending: "not started",
}

/** One check of the current round. The icon and the hidden text carry the verdict, not only the color. */
export function VerdictChip({ chip, className }: { chip: RoundChip; className?: string }) {
  const Icon = ICON[chip.verdict]
  const label = CHECK_LABEL[chip.check]
  return (
    <span
      title={`${label}: ${VERDICT_TEXT[chip.verdict]}`}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-md border px-2 font-mono text-footnote font-medium",
        TONE_CLASS[VERDICT_TONE[chip.verdict]],
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn("size-3", chip.verdict === "running" && "motion-safe:animate-spin")}
      />
      {label}
      <span className="sr-only">{VERDICT_TEXT[chip.verdict]}</span>
    </span>
  )
}
