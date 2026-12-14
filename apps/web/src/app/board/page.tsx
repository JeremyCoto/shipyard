import { SearchX } from "lucide-react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { BoardColumns } from "@/components/board/board-columns"
import { BoardFilterBar } from "@/components/board/board-filter-bar"
import { PageHeader } from "@/components/layout/page-header"
import { LiveUpdates } from "@/components/live/live-updates"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import { EmptyState } from "@/components/states/empty-state"
import {
  applyBoardFilters,
  groupByColumn,
  hasActiveFilters,
  parseBoardFilters,
  serializeBoardFilters,
} from "@/lib/board-filters"
import { pipelineState } from "@/lib/pipeline"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"

export const metadata: Metadata = {
  title: "Board",
  description: "Every Shipyard job by stage, updated live.",
}

const DEFAULT_MAX_ROUNDS = 3

export default async function BoardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await connection()
  const filters = parseBoardFilters(await searchParams)
  const includeSamples = await resolveIncludeSamples(filters.samples)
  const jobs = await getJobCards(includeSamples)
  const visible = applyBoardFilters(jobs, filters)
  const now = new Date()

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Board"
        title="Every job, by stage"
        description="Cards move on their own as agents and scripts finish their work. Needs human is where a person has to decide."
        actions={<LiveUpdates />}
      />
      <PipelineFilter
        state={pipelineState(jobs)}
        maxRounds={DEFAULT_MAX_ROUNDS}
        query={serializeBoardFilters(filters)}
      />
      <BoardFilterBar filters={filters} showingSamples={includeSamples} />
      <p role="status" className="text-sm text-text-muted">
        Showing {visible.length} of {jobs.length} jobs
        {includeSamples ? ", sample jobs included" : ""}.
      </p>
      {visible.length === 0 && hasActiveFilters(filters) ? (
        <EmptyState
          icon={SearchX}
          title="No jobs match these filters"
          description="Clear a filter or pick another stage to see more jobs."
        />
      ) : (
        <BoardColumns groups={groupByColumn(visible)} now={now} />
      )}
    </div>
  )
}
