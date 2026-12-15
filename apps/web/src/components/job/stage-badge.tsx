import type { Stage } from "@shipyard/core"
import { cn } from "@/lib/utils"
import { STAGE_LABEL, stageTone, TONE_CLASS } from "@/lib/stages"

export function StageBadge({ stage, className }: { stage: Stage; className?: string }) {
  const tone = stageTone(stage)
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-2 rounded-full border px-2 text-footnote font-medium",
        TONE_CLASS[tone],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full bg-current",
          tone === "running" && "animate-pulse-soft",
        )}
      />
      {STAGE_LABEL[stage]}
    </span>
  )
}
