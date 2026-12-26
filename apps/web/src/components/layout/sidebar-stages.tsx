import { connection } from "next/server"
import { Skeleton } from "@/components/ui/skeleton"
import { groupByColumn } from "@/lib/board-filters"
import { BOARD_COLUMNS } from "@/lib/stages"
import type { JobCardView } from "@/lib/view-models"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"
import { logger } from "@/server/logger"
import { SidebarStageLinks } from "./sidebar-stage-links"

/**
 * Live counts per stage; re-rendered with the page whenever Realtime reports a change. It sits
 * in the root layout, so a failed read must not take every page down: the links stay, the
 * counts show as unavailable, and the page's own error boundary explains the outage.
 */
export async function SidebarStages() {
  await connection()
  let jobs: JobCardView[] | null
  try {
    jobs = await getJobCards(await resolveIncludeSamples(undefined))
  } catch (error) {
    logger.error({ err: error }, "sidebar stage counts failed")
    jobs = null
  }
  const groups = jobs ? groupByColumn(jobs) : null
  const stages = BOARD_COLUMNS.map((column) => ({
    id: column.id,
    label: column.label,
    count: groups ? groups[column.id].length : null,
  }))
  return <SidebarStageLinks stages={stages} />
}

export function SidebarStagesSkeleton() {
  return (
    <div role="status" aria-label="Loading stages" className="flex flex-col gap-1">
      {BOARD_COLUMNS.map((column) => (
        <div key={column.id} aria-hidden className="flex h-9 items-center px-3">
          <Skeleton className="h-4 w-full rounded-sm" />
        </div>
      ))}
    </div>
  )
}
