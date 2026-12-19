import type { Stage } from "@shipyard/core"
import type { Route } from "next"
import { formatUsd } from "./format"
import { summarizeLine } from "./stages"

/** The seven stops of the overview's pipeline line, left to right. */
export const LINE_NODES = [
  { id: "intake", label: "Intake" },
  { id: "spec", label: "Spec" },
  { id: "build", label: "Build" },
  { id: "gate", label: "Gate" },
  { id: "review", label: "Review" },
  { id: "approve", label: "Approve" },
  { id: "merge", label: "Merge" },
] as const

export type LineNodeId = (typeof LINE_NODES)[number]["id"]

/** Where a job in flight sits on the line; jobs waiting on a person or finished are off it. */
export function lineNodeOf(stage: Stage): LineNodeId | null {
  switch (stage) {
    case "queued":
    case "intake":
      return "intake"
    case "spec":
    case "build":
    case "gate":
    case "review":
    case "approve":
      return stage
    case "merging":
      return "merge"
    default:
      return null
  }
}

interface LineJob {
  id: string
  slug: string
  issueNumber: number
  issueTitle: string
  stage: Stage
  updatedAt: string
}

export interface LineDot {
  id: string
  slug: string
  issueNumber: number
  issueTitle: string
  stage: Stage
  node: LineNodeId
  /** Waiting for a free slot: drawn as an empty ring rather than a dot. */
  queued: boolean
  since: string
}

/** One dot per job in flight, oldest first within a node so dots keep their order as they move. */
export function lineDots(jobs: readonly LineJob[]): LineDot[] {
  return jobs
    .flatMap((job) => {
      const node = lineNodeOf(job.stage)
      return node === null
        ? []
        : [
            {
              id: job.id,
              slug: job.slug,
              issueNumber: job.issueNumber,
              issueTitle: job.issueTitle,
              stage: job.stage,
              node,
              queued: job.stage === "queued",
              since: job.updatedAt,
            },
          ]
    })
    .sort((a, b) => a.since.localeCompare(b.since))
}

/** Dots per node, in line order: the phone layout lists these as rows. */
export function lineCounts(dots: readonly LineDot[]): Record<LineNodeId, number> {
  const counts = Object.fromEntries(LINE_NODES.map(({ id }) => [id, 0])) as Record<
    LineNodeId,
    number
  >
  for (const dot of dots) counts[dot.node] += 1
  return counts
}

/** "$0.00 of $5": real spend against the lifetime cap, or just the spend when there is no cap. */
export function formatSpend(spentUsd: number, capUsd: number | null): string {
  const spent = formatUsd(spentUsd)
  if (capUsd === null) return `${spent} · no cap`
  const cap = Number.isInteger(capUsd) ? `$${String(capUsd)}` : formatUsd(capUsd)
  return `${spent} of ${cap}`
}

const plural = (n: number, word: string) => `${String(n)} ${word}${n === 1 ? "" : "s"}`

export interface LineMetric {
  id: "in_flight" | "waiting" | "merged" | "spend"
  label: string
  value: string
  detail: string
}

/**
 * The four numbers under the hero. They come from the same stages the board groups by, so the
 * board and the overview can never disagree (a test pins it).
 */
export function lineMetrics(
  jobs: readonly LineJob[],
  spend: { spentUsd: number; capUsd: number | null },
): LineMetric[] {
  const line = summarizeLine(jobs)
  return [
    {
      id: "in_flight",
      label: "In flight",
      value: String(line.inFlight),
      detail: line.queued > 0 ? `${String(line.queued)} queued` : "Agents or checks at work",
    },
    {
      id: "waiting",
      label: "Waiting on a person",
      value: String(line.waiting),
      detail: `${plural(line.waitingDecision, "decision")} · ${String(line.waitingInfo)} missing info`,
    },
    { id: "merged", label: "Merged", value: String(line.merged), detail: "Shipped to main" },
    {
      id: "spend",
      label: "Spend",
      value: formatSpend(spend.spentUsd, spend.capUsd),
      detail: "Real model spend, all time",
    },
  ]
}

/** Where a metric leads: its slice of the board or the waiting inbox. Spend has no list. */
export function metricHref(id: LineMetric["id"], samples: boolean | undefined): Route | null {
  const sample = samples === undefined ? "" : `samples=${samples ? "1" : "0"}`
  const join = (path: string, query: string) =>
    (query && sample
      ? `${path}?${query}&${sample}`
      : query || sample
        ? `${path}?${query || sample}`
        : path) as Route
  if (id === "in_flight") return join("/board", "outcome=active")
  if (id === "merged") return join("/board", "outcome=merged")
  if (id === "waiting") return join("/waiting", "")
  return null
}
