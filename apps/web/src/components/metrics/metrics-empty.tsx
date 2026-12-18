import { ChartNoAxesColumn, PlayCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IntentLink } from "@/components/layout/intent-link"
import { cn } from "@/lib/utils"
import { METRICS } from "./metric-definitions"

/**
 * Shown until the first real job runs: what the metrics will measure, and a way to see one.
 * It keeps the page's one gutter and hairline dividers, like the strip it stands in for.
 */
export function MetricsEmpty() {
  return (
    <div className="@container gutter-x">
      <div className="grid border-t @4xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-3 py-6 @4xl:pr-8">
          <h3 className="flex items-center gap-2 text-label font-medium text-text">
            <ChartNoAxesColumn aria-hidden className="size-4 text-text-muted" />
            No real jobs yet
          </h3>
          <p className="text-label text-pretty text-text-muted">
            These numbers count real issues only, never the samples. Watch a recorded job to see
            what they will measure.
          </p>
          <Button asChild size="sm" variant="outline">
            <IntentLink href="/replay">
              <PlayCircle aria-hidden />
              Watch a replay
            </IntentLink>
          </Button>
        </div>
        <ul
          aria-label="What the metrics will show"
          className="grid grid-cols-2 border-t @4xl:grid-cols-5 @4xl:border-t-0 @4xl:border-l"
        >
          {METRICS.map(({ id, label, hint, icon: Icon }, i) => (
            <li
              key={id}
              className={cn(
                "flex flex-col gap-3 py-6 @4xl:px-5",
                i % 2 === 0 ? "pr-4" : "border-l pl-4",
                i >= 2 && "border-t @4xl:border-t-0",
                i % 2 === 0 && i > 0 && "@4xl:border-l",
                i === METRICS.length - 1 && "col-span-2 @4xl:col-span-1",
              )}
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
    </div>
  )
}
