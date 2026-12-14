import { connection } from "next/server"
import { Skeleton } from "@/components/ui/skeleton"
import { groupByColumn } from "@/lib/board-filters"
import { BOARD_COLUMNS } from "@/lib/stages"
import { getJobCards, resolveIncludeSamples } from "@/server/dashboard"
import { SidebarStageLinks } from "./sidebar-stage-links"

/** Live counts per stage; re-rendered with the page whenever Realtime reports a change. */
export async function SidebarStages() {
  await connection()
  const jobs = await getJobCards(await resolveIncludeSamples(undefined))
  const groups = groupByColumn(jobs)
  const stages = BOARD_COLUMNS.map((column) => ({
    id: column.id,
    label: column.label,
    count: groups[column.id].length,
  }))
  return <SidebarStageLinks stages={stages} />
}

export function SidebarStagesSkeleton() {
  return (
    <div role="status" aria-label="Loading stages" className="flex flex-col gap-0.5">
      {BOARD_COLUMNS.map((column) => (
        <Skeleton key={column.id} aria-hidden className="mx-2.5 my-[9px] h-4 rounded" />
      ))}
    </div>
  )
}
