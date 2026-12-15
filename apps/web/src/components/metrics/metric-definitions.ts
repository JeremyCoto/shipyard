import { CircleDollarSign, GitMerge, Hash, Timer, UserRound, type LucideIcon } from "lucide-react"
import type { MetricFormat } from "@/lib/metric-format"

export type MetricId = "jobs" | "autoMerged" | "escalated" | "avgCost" | "leadTime"

export interface MetricDefinition {
  id: MetricId
  label: string
  /** What the number means, in one line. */
  hint: string
  format: MetricFormat
  icon: LucideIcon
}

/** The overview metrics, in display order. Tiles and the empty state both read this. */
export const METRICS: readonly MetricDefinition[] = [
  {
    id: "jobs",
    label: "Jobs",
    hint: "Issues the factory has taken on.",
    format: "count",
    icon: Hash,
  },
  {
    id: "autoMerged",
    label: "Auto-merged",
    hint: "Finished jobs merged without a person.",
    format: "percent",
    icon: GitMerge,
  },
  {
    id: "escalated",
    label: "Escalated",
    hint: "Jobs that needed a human at least once.",
    format: "percent",
    icon: UserRound,
  },
  {
    id: "avgCost",
    label: "Avg cost per job",
    hint: "Model spend per finished job.",
    format: "usd",
    icon: CircleDollarSign,
  },
  {
    id: "leadTime",
    label: "Median lead time",
    hint: "From label to merge, for merged jobs.",
    format: "duration",
    icon: Timer,
  },
]
