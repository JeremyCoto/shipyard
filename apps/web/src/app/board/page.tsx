import { SearchX } from "lucide-react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { BoardColumns } from "@/components/board/board-columns"
import { BoardFilterBar } from "@/components/board/board-filter-bar"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Panel } from "@/components/layout/panel"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import { EmptyState } from "@/components/states/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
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

interface BoardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// The header paints at once; the board itself waits for data behind a skeleton.
export default function BoardPage({ searchParams }: BoardPageProps) {
  return (
    <PageContainer>
      <PageHeader
        title="Every job, by stage"
        description="Cards move on their own as agents and scripts finish their work. Needs human is where a person has to decide."
      />
      <Suspense fallback={<BoardSkeleton />}>
        <BoardContent searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  )
}

async function BoardContent({ searchParams }: BoardPageProps) {
  await connection()
  const filters = parseBoardFilters(await searchParams)
  const includeSamples = await resolveIncludeSamples(filters.samples)
  const jobs = await getJobCards(includeSamples)
  const visible = applyBoardFilters(jobs, filters)
  const now = new Date()

  return (
    <>
      <Panel
        title="Pipeline"
        titleId="pipeline"
        description="Pick a stage to filter the board; pick it again to clear."
      >
        <PipelineFilter
          state={pipelineState(jobs)}
          maxRounds={DEFAULT_MAX_ROUNDS}
          query={serializeBoardFilters(filters)}
        />
      </Panel>
      <BoardFilterBar filters={filters} showingSamples={includeSamples} />
      {visible.length === 0 && hasActiveFilters(filters) ? (
        <EmptyState
          icon={SearchX}
          title="No jobs match these filters"
          description="Clear a filter or pick another stage to see more jobs."
        />
      ) : (
        <BoardColumns
          groups={groupByColumn(visible)}
          now={now}
          summary={
            <p role="status" className="text-sm text-text-muted">
              Showing {visible.length} of {jobs.length} jobs
              {includeSamples ? ", sample jobs included" : ""}.
            </p>
          }
        />
      )}
    </>
  )
}

function BoardSkeleton() {
  return (
    <div role="status" aria-label="Loading the board" className="flex flex-col gap-6">
      <Skeleton aria-hidden className="h-56 w-full rounded-xl" />
      <Skeleton aria-hidden className="h-20 w-full rounded-xl" />
      <div aria-hidden className="flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-72 w-72 shrink-0 rounded-xl" />
        ))}
      </div>
    </div>
  )
}
