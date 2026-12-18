import { Skeleton } from "@/components/ui/skeleton"
import type { LineMetric } from "@/lib/overview-line"
import { cn } from "@/lib/utils"
import { CrossfadeValue } from "./crossfade-value"

/**
 * Four numbers in one row, split by hairlines: no boxes, no display type. The figures share the
 * board's stage rules, so a reader who opens the board finds the same counts.
 */
export function MetricsStrip({ metrics }: { metrics: readonly LineMetric[] | null }) {
  return (
    <dl
      data-tour="glance"
      aria-label="The line in numbers"
      className="grid grid-cols-2 border-t @2xl:grid-cols-4"
    >
      {(metrics ?? PLACEHOLDERS).map((metric, i) => (
        <div
          key={metric.id}
          data-metric={metric.id}
          className={cn(
            "flex min-w-0 flex-col gap-1 py-6 @2xl:px-6 @2xl:first:pl-0",
            // Hairline dividers: between columns, and between the two rows of the 2×2 grid.
            i % 2 === 1 && "border-l pl-4 @2xl:pl-6",
            i % 2 === 0 && i > 0 && "@2xl:border-l",
            i >= 2 && "border-t @2xl:border-t-0",
            i % 2 === 0 && "pr-4",
          )}
        >
          <dt className="text-label text-text-muted">{metric.label}</dt>
          <dd className="h-7">
            {metrics ? (
              <span
                data-metric-value
                className={cn(
                  "block text-figure tabular-nums",
                  metric.id === "waiting" && metric.value !== "0" ? "text-danger" : "text-text",
                )}
              >
                <CrossfadeValue value={metric.value} />
              </span>
            ) : (
              <Skeleton className="h-7 w-16" />
            )}
          </dd>
          <dd className="truncate text-footnote text-text-muted">
            {metrics ? metric.detail : "\u00a0"}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const PLACEHOLDERS: readonly LineMetric[] = [
  { id: "in_flight", label: "In flight", value: "", detail: "" },
  { id: "waiting", label: "Waiting on a person", value: "", detail: "" },
  { id: "merged", label: "Merged", value: "", detail: "" },
  { id: "spend", label: "Spend", value: "", detail: "" },
]
