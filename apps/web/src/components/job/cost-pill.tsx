import { cn } from "@/lib/utils"
import { formatUsd } from "@/lib/format"

export function CostPill({ usd, className }: { usd: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded bg-surface px-1.5 font-mono text-2xs text-text-muted tabular-nums",
        className,
      )}
    >
      <span className="sr-only">Cost </span>
      {formatUsd(usd)}
    </span>
  )
}
