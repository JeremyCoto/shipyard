import { SearchX } from "lucide-react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { BoardBodySkeleton } from "@/components/board/board-body-skeleton"
import { BoardColumns } from "@/components/board/board-columns"
import { BoardFilterBar } from "@/components/board/board-filter-bar"
import { BoardScrollButtons, BoardScrollProvider } from "@/components/board/board-scroll"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import {
  PipelineScrollButtons,
  PipelineScrollProvider,
} from "@/components/pipeline/pipeline-scroll"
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

interface BoardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// The header paints at once; the board itself waits for data behind a skeleton.
export default function BoardPage({ searchParams }: BoardPageProps) {
  return (
    <PageContainer>
      <PageHeader
        title="Every job, by stage"
        description="Cards move on their own as agents and scripts finish. Needs human is where a person decides."
      />
      <Suspense fallback={<BoardBodySkeleton />}>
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
  const nothingMatches = visible.length === 0 && hasActiveFilters(filters)

  return (
    <>
      <PipelineScrollProvider>
        <Section
          title="Pipeline"
          titleId="pipeline"
          description="Pick a stage to filter the board; pick it again to clear."
          actions={<PipelineScrollButtons />}
          canvas
        >
          <PipelineFilter
            state={pipelineState(jobs)}
            maxRounds={DEFAULT_MAX_ROUNDS}
            query={serializeBoardFilters(filters)}
          />
        </Section>
      </PipelineScrollProvider>
      <BoardScrollProvider>
        <div className="flex flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b gutter-x py-2">
            <BoardFilterBar filters={filters} showingSamples={includeSamples} />
            {/* As tall as the arrows, so they can appear once measured without moving anything. */}
            <div className="ml-auto flex min-h-8 items-center gap-3">
              <BoardScrollButtons />
              <p role="status" className="text-footnote whitespace-nowrap text-text-muted">
                Showing {visible.length} of {jobs.length} jobs
                {includeSamples ? ", samples included" : ""}
              </p>
            </div>
          </div>
          {nothingMatches ? (
            <div className="gutter-x py-8">
              <EmptyState
                icon={SearchX}
                title="No jobs match these filters"
                description="Clear a filter or pick another stage to see more jobs."
              />
            </div>
          ) : (
            <BoardColumns groups={groupByColumn(visible)} now={new Date()} />
          )}
        </div>
      </BoardScrollProvider>
    </>
  )
}
