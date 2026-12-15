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
    <div className={cn("flex flex-col gap-2 bg-bg px-5 py-5", className)}>
      <p className="text-footnote font-medium text-text-muted">{label}</p>
      <p className="font-mono text-title text-text tabular-nums">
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
