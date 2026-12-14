import { cn } from "@/lib/utils"
import type { MetricFormat } from "@/lib/metric-format"
import { AnimatedNumber } from "./animated-number"
import { Sparkline } from "./sparkline"

interface MetricTileProps {
  label: string
  value: number | null
  format: MetricFormat
  hint: string
  series?: readonly number[]
  className?: string
}

export function MetricTile({ label, value, format, hint, series, className }: MetricTileProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-xl border bg-surface p-4 shadow-raised",
        className,
      )}
    >
      <p className="text-xs font-medium text-text-muted">{label}</p>
      <p className="font-mono text-2xl font-semibold tracking-tight text-text">
        {value === null ? (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">No data yet</span>
          </>
        ) : (
          <AnimatedNumber value={value} format={format} />
        )}
      </p>
      {series && <Sparkline values={series} label={`${label} trend: ${series.join(", ")}`} />}
      <p className="text-2xs text-text-muted">{hint}</p>
    </div>
  )
}
