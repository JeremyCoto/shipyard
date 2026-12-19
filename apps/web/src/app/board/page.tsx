import { Inbox, SearchX } from "lucide-react"
import type { Metadata, Route } from "next"
import { connection } from "next/server"
import { Suspense } from "react"
import { BoardBodySkeleton } from "@/components/board/board-body-skeleton"
import { BoardColumns } from "@/components/board/board-columns"
import { BoardFilterBar } from "@/components/board/board-filter-bar"
import { EmptyStages } from "@/components/board/empty-stages"
import { BoardScrollButtons, BoardScrollProvider } from "@/components/board/board-scroll"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { PipelineFilter } from "@/components/pipeline/pipeline-filter"
import {
  PipelineScrollButtons,
  PipelineScrollProvider,
} from "@/components/pipeline/pipeline-scroll"
import { EmptyState } from "@/components/states/empty-state"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import {
  applyBoardFilters,
  groupByColumn,
  hasActiveFilters,
  parseBoardFilters,
  serializeBoardFilters,
  type BoardFilters,
} from "@/lib/board-filters"
import { pipelineState } from "@/lib/pipeline"
import { BOARD_COLUMNS, COLUMN_COPY } from "@/lib/stages"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"

export const metadata: Metadata = {
  title: "Board",
  description: "Every Shipyard job by stage, updated live.",
}

const DEFAULT_MAX_ROUNDS = 3

function allStagesHref(filters: BoardFilters): Route {
  const query = serializeBoardFilters({ ...filters, column: null })
  return query ? (`/board?${query}` as Route) : "/board"
}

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
  const groups = groupByColumn(visible)
  // A stage chosen in the pipeline narrows the board to that one column.
  const inScope = BOARD_COLUMNS.filter((c) => !filters.column || c.id === filters.column)
  const filled = inScope.filter((c) => groups[c.id].length > 0).map((c) => c.id)
  const empty = inScope.filter((c) => groups[c.id].length === 0).map((c) => c.id)
  const chosen = filters.column ? BOARD_COLUMNS.find((c) => c.id === filters.column) : undefined

  return (
    <>
      <PipelineScrollProvider>
        <Section
          title="Pipeline"
          titleId="pipeline"
          description="Pick a stage to filter the board; pick it again to clear."
          // The arrows only drive the wide, sideways line; phones swipe the strip.
          actions={
            <span className="hidden lg:contents">
              <PipelineScrollButtons />
            </span>
          }
          canvas
        >
          <PipelineFilter
            state={pipelineState(jobs)}
            maxRounds={DEFAULT_MAX_ROUNDS}
            query={serializeBoardFilters(filters)}
            narrow="strip"
          />
        </Section>
      </PipelineScrollProvider>
      <BoardScrollProvider>
        <div className="flex flex-1 flex-col">
          <div className="border-b gutter-x py-2">
            <BoardFilterBar filters={filters} showingSamples={includeSamples} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b gutter-x py-1">
            {chosen || nothingMatches ? null : <EmptyStages columns={empty} filters={filters} />}
            {/* As tall as the arrows, so they can appear once measured without moving anything. */}
            <div className="ml-auto flex min-h-8 items-center gap-3">
              <span className="hidden md:contents">
                <BoardScrollButtons />
              </span>
              <p
                aria-hidden
                className="hidden items-center gap-1 text-footnote text-text-faint lg:flex pointer-coarse:hidden"
              >
                <Kbd>j</Kbd>
                <Kbd>k</Kbd>
                <span className="mr-2">move</span>
                <Kbd>↵</Kbd>
                <span className="mr-2">open</span>
                <Kbd>esc</Kbd>
                <span>clear</span>
              </p>
              <p role="status" className="text-footnote whitespace-nowrap text-text-muted">
                Showing {visible.length} of {jobs.length} jobs
                {includeSamples ? ", samples included" : ""}
              </p>
            </div>
          </div>
          {chosen && visible.length === 0 ? (
            <div className="gutter-x py-8">
              <EmptyState
                icon={Inbox}
                title={`Nothing in ${chosen.label} right now`}
                description={COLUMN_COPY[chosen.id].hint}
                action={
                  <Button variant="outline" asChild>
                    <IntentLink href={allStagesHref(filters)}>Show every stage</IntentLink>
                  </Button>
                }
              />
            </div>
          ) : nothingMatches || filled.length === 0 ? (
            <div className="gutter-x py-8">
              <EmptyState
                icon={SearchX}
                title={nothingMatches ? "No jobs match these filters" : "No jobs yet"}
                description={
                  nothingMatches
                    ? "Clear a filter or pick another stage to see more jobs."
                    : "Label an issue factory in the playground and it shows up here."
                }
              />
            </div>
          ) : (
            <BoardColumns groups={groups} columns={filled} now={new Date()} />
          )}
        </div>
      </BoardScrollProvider>
    </>
  )
}
