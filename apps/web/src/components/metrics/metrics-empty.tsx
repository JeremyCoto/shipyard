import { ChartNoAxesColumn, PlayCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IntentLink } from "@/components/layout/intent-link"
import { METRICS } from "./metric-definitions"

/** Shown until the first real job runs: what the metrics will measure, and a way to see one. */
export function MetricsEmpty() {
  return (
    <div className="grid border-t xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className="flex flex-col items-start gap-4 gutter-x py-5 xl:pr-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <ChartNoAxesColumn aria-hidden className="size-4" />
          </span>
          <h3 className="text-body font-semibold text-text">No real jobs yet</h3>
        </div>
        <p className="text-label text-pretty text-text-muted">
          These numbers count real issues only, never the samples. Watch a recorded job to see what
          they will measure.
        </p>
        <Button asChild size="sm">
          <IntentLink href="/replay">
            <PlayCircle aria-hidden />
            Watch a replay
          </IntentLink>
        </Button>
      </div>
      {/* Hairlines between cells come from the 1px gaps over a hairline-colored backdrop. */}
      <ul
        aria-label="What the metrics will show"
        className="grid grid-cols-2 gap-px border-t bg-(--hairline) xl:grid-cols-5 xl:border-t-0 xl:border-l"
      >
        {METRICS.map(({ id, label, hint, icon: Icon }) => (
          <li
            key={id}
            className="flex flex-col gap-3 bg-bg gutter-x py-5 last:col-span-2 xl:px-5 xl:last:col-span-1"
          >
            <Icon aria-hidden className="size-4 text-text-faint" />
            <div className="flex flex-col gap-1">
              <p className="text-label font-medium text-text">{label}</p>
              <p className="text-footnote text-pretty text-text-muted">{hint}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
