import { ChartNoAxesColumn, PlayCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { METRICS } from "./metric-definitions"
import { IntentLink } from "@/components/layout/intent-link"

/** Shown until the first real job runs: what the metrics will measure, and a way to see one. */
export function MetricsEmpty() {
  return (
    // Laid out by its own width: side by side only when the definitions get two real columns.
    <div className="@container overflow-hidden rounded-2xl border bg-surface shadow-panel">
      <div className="grid @5xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-6 border-b p-6 @lg:p-8 @5xl:border-r @5xl:border-b-0">
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <ChartNoAxesColumn aria-hidden className="size-5" />
          </span>
          <div className="flex flex-col gap-2">
            <h3 className="text-headline text-text">No real jobs yet</h3>
            <p className="text-body text-pretty text-text-muted">
              These numbers count real issues only, never the samples. Watch a recorded job to see
              what they will measure.
            </p>
          </div>
          <Button asChild>
            <IntentLink href="/replay">
              <PlayCircle aria-hidden />
              Watch a replay
            </IntentLink>
          </Button>
        </div>
        <ul
          aria-label="What the metrics will show"
          className="grid gap-px bg-(--hairline) @lg:grid-cols-2"
        >
          {METRICS.map(({ id, label, hint, icon: Icon }) => (
            <li key={id} className="flex gap-4 bg-surface p-5 @lg:p-6 @lg:last:col-span-2">
              <Icon aria-hidden className="size-5 shrink-0 text-text-faint" />
              <div className="flex flex-col gap-1">
                <p className="text-label font-medium text-text">{label}</p>
                <p className="text-footnote text-text-muted">{hint}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
