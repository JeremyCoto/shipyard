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

/** One cell of the metrics strip: label, the number, and what it means. No frame of its own. */
export function MetricTile({ label, value, format, hint, series, className }: MetricTileProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 py-6", className)}>
      <p className="text-label text-text-muted">{label}</p>
      <p className="text-figure text-text tabular-nums">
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
      <p className="text-footnote text-text-muted">{hint}</p>
    </div>
  )
}
