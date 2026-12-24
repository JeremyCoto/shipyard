import { ChartNoAxesColumn, PlayCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { IntentLink } from "@/components/layout/intent-link"
import { cn } from "@/lib/utils"
import { METRICS } from "./metric-definitions"

/**
 * Shown until the first real job runs: what the metrics will measure, and a way to see one.
 * It keeps the page's one gutter and hairline dividers, like the strip it stands in for.
 */
const CELL = "flex flex-col items-start gap-3 py-6"

export function MetricsEmpty() {
  return (
    // Six equal columns on a wide screen (the note and the five measures), three on a laptop,
    // two on a phone: every row is full, so no cell is left blank.
    <div className="@container border-t gutter-x">
      <div className="hairline-grid grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-6">
        <div className={cn(CELL, "col-span-2 @3xl:col-span-1")}>
          <h3 className="flex items-center gap-2 text-label font-medium text-text">
            <ChartNoAxesColumn aria-hidden className="size-4 text-text-muted" />
            No real jobs yet
          </h3>
          <p className="text-footnote text-pretty text-text-muted">
            These numbers count real issues only, never the samples. Watch a recorded job to see
            what they will measure.
          </p>
          <Button asChild size="sm" variant="outline" className="mt-auto">
            <IntentLink href="/replay">
              <PlayCircle aria-hidden />
              Watch a replay
            </IntentLink>
          </Button>
        </div>
        <ul aria-label="What the metrics will show" className="contents">
          {METRICS.map(({ id, label, hint, icon: Icon }) => (
            // Two columns on a phone: the note fills the first row, so the fifth measure takes a
            // whole row rather than leaving a blank cell beside it.
            <li key={id} className={cn(CELL, "last:col-span-2 @3xl:last:col-span-1")}>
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
