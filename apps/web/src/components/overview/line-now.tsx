import { connection } from "next/server"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import {
  earlierResults,
  lineCounts,
  lineDots,
  lineMetrics,
  lineStatus,
  LINE_NODES,
} from "@/lib/overview-line"
import { STAGE_LABEL, stageTone, summarizeLine } from "@/lib/stages"
import { getJobCards, getSpend, resolveIncludeSamples } from "@/server/dashboard"
import { MetricsStrip } from "./metrics-strip"
import { PipelineLine, type LineDotView, type LineResultView } from "./pipeline-line"

const NODE_LABEL = Object.fromEntries(LINE_NODES.map((n) => [n.id, n.label]))
const TITLE_MAX = 32
/** Results an empty line may list; how many show depends on the room left (globals.css). */
const EARLIER = 5
// Grid cells of the overview's 12 columns: the line beside the statement, the strip under both.
const LINE_CELL = "@4xl:col-span-5"
const STRIP_CELL = "col-span-full"

const stopLabel = (dot: { queued: boolean; node: string }) =>
  dot.queued ? "Queued" : (NODE_LABEL[dot.node] ?? "")
const shorten = (title: string) =>
  title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1).trimEnd()}…` : title

/** The line and its four numbers. Same jobs and sample rule as the board, so both agree. */
export async function LineNow({
  includeSamples: requested,
}: {
  includeSamples: boolean | undefined
}) {
  await connection()
  const includeSamples = await resolveIncludeSamples(requested)
  const [jobs, spend] = await Promise.all([getJobCards(includeSamples), getSpend()])
  const now = new Date()
  const dots = lineDots(jobs)
  const views: LineDotView[] = dots.map((dot) => ({
    id: dot.id,
    slug: dot.slug,
    node: dot.node,
    queued: dot.queued,
    label: `#${String(dot.issueNumber)} ${shorten(dot.issueTitle)} · ${stopLabel(dot)} · ${formatDuration(elapsedSeconds(dot.since, null, now))}`,
    issueNumber: dot.issueNumber,
    title: dot.issueTitle,
    stageLabel: stopLabel(dot),
    time: `for ${formatDuration(elapsedSeconds(dot.since, null, now))}`,
  }))
  const { latest } = summarizeLine(jobs)
  const earlier: LineResultView[] = earlierResults(jobs, latest?.id ?? null, EARLIER).map(
    (job) => ({
      id: job.id,
      slug: job.slug,
      tone: stageTone(job.stage),
      issueNumber: job.issueNumber,
      title: job.issueTitle,
      stageLabel: STAGE_LABEL[job.stage],
      time: `${formatDuration(elapsedSeconds(job.updatedAt, null, now))} ago`,
    }),
  )

  return (
    <>
      <div className={LINE_CELL}>
        <PipelineLine
          dots={views}
          counts={lineCounts(dots)}
          status={lineStatus(jobs)}
          sample={includeSamples}
          earlier={earlier}
          lastMove={
            latest
              ? {
                  issueNumber: latest.issueNumber,
                  slug: latest.slug,
                  title: latest.issueTitle,
                  stageLabel: STAGE_LABEL[latest.stage],
                  tone: stageTone(latest.stage),
                  ago: `${formatDuration(elapsedSeconds(latest.updatedAt, null, now))} ago`,
                }
              : null
          }
        />
      </div>
      <div className={STRIP_CELL}>
        <MetricsStrip metrics={lineMetrics(jobs, spend)} samples={requested} />
      </div>
    </>
  )
}

/** Same footprint as the loaded line and strip, so nothing shifts when they arrive. */
export function LineNowSkeleton() {
  return (
    <>
      <div
        role="status"
        aria-label="Loading the line"
        className={cn(LINE_CELL, "flex flex-col gap-4")}
      >
        <Skeleton className="h-6 w-40" />
        <Skeleton className="hidden h-20 w-full rounded-xl @md:block @4xl:flex-1" />
        <Skeleton className="h-[19.375rem] w-full rounded-xl @md:hidden" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
      <div aria-hidden className={STRIP_CELL}>
        <MetricsStrip metrics={null} />
      </div>
    </>
  )
}
