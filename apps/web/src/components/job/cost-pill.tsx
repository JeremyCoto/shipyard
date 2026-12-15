import { cn } from "@/lib/utils"
import { formatUsd } from "@/lib/format"

export function CostPill({ usd, className }: { usd: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full bg-white/[0.04] px-2 font-mono text-footnote text-text-muted tabular-nums",
        className,
      )}
    >
      <span className="sr-only">Cost </span>
      {formatUsd(usd)}
    </span>
  )
}
