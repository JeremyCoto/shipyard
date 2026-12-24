import { ArrowRight } from "lucide-react"
import { IntentLink } from "@/components/layout/intent-link"
import { Skeleton } from "@/components/ui/skeleton"
import { metricHref, type LineMetric } from "@/lib/overview-line"
import { cn } from "@/lib/utils"
import { CrossfadeValue } from "./crossfade-value"

/**
 * Four numbers in one row, split by hairlines: no boxes, no display type. The figures share the
 * board's stage rules, so a reader who opens the board finds the same counts.
 */
interface MetricsStripProps {
  metrics: readonly LineMetric[] | null
  /** The overview's sample choice, carried into the views the numbers link to. */
  samples?: boolean | undefined
}

/** Where each number opens: the board narrowed to those jobs, or the waiting list. Spend has
 * no list of its own, so it is not a link. */
export function MetricsStrip({ metrics, samples }: MetricsStripProps) {
  return (
    <dl
      data-tour="glance"
      aria-label="The line in numbers"
      className="grid grid-cols-2 border-t @2xl:grid-cols-4"
    >
      {(metrics ?? PLACEHOLDERS).map((metric, i) => {
        const href = metrics ? metricHref(metric.id, samples) : null
        return (
          <div
            key={metric.id}
            data-metric={metric.id}
            className={cn(
              "group relative flex min-w-0 flex-col gap-1 py-6 transition-colors @2xl:px-6 @2xl:first:pl-0",
              "has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-focus has-[a:focus-visible]:ring-inset has-[a:hover]:bg-(--hover-tint)",
              // Hairline dividers: between columns, and between the two rows of the 2×2 grid.
              i % 2 === 1 && "border-l pl-4 @2xl:pl-6",
              i % 2 === 0 && i > 0 && "@2xl:border-l",
              i >= 2 && "border-t @2xl:border-t-0",
              i % 2 === 0 && "pr-4",
            )}
          >
            <dt className="flex items-center gap-1 text-label text-text-muted">
              {href ? (
                <IntentLink
                  href={href}
                  className="inline-flex touch-target items-center outline-none group-hover:text-text after:absolute after:inset-0"
                >
                  {metric.label}
                </IntentLink>
              ) : (
                metric.label
              )}
              {href ? (
                <ArrowRight
                  aria-hidden
                  className="size-3.5 text-text-faint opacity-0 transition-opacity group-hover:opacity-100 group-has-[a:focus-visible]:opacity-100"
                />
              ) : null}
            </dt>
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
            <dd data-metric-detail className="truncate text-footnote text-text-muted">
              {metrics ? metric.detail : "\u00a0"}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

const PLACEHOLDERS: readonly LineMetric[] = [
  { id: "in_flight", label: "In flight", value: "", detail: "" },
  { id: "waiting", label: "Waiting on a person", value: "", detail: "" },
  { id: "merged", label: "Merged", value: "", detail: "" },
  { id: "spend", label: "Spend", value: "", detail: "" },
]
