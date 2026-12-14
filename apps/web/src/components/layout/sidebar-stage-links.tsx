"use client"

import type { Route } from "next"
import { usePathname, useSearchParams } from "next/navigation"
import type { BoardColumnId } from "@/lib/stages"
import { cn } from "@/lib/utils"
import { SidebarItem } from "./sidebar-item"

export interface StageCount {
  id: BoardColumnId
  label: string
  count: number
}

function dotClass(id: BoardColumnId, count: number): string {
  if (count === 0) return "bg-idle"
  if (id === "needs_human") return "bg-danger"
  if (id === "done") return "bg-merged"
  return "bg-accent"
}

/** One row per board column, with how many jobs sit there right now. */
export function SidebarStageLinks({ stages }: { stages: readonly StageCount[] }) {
  const pathname = usePathname()
  const column = useSearchParams().get("column")
  return (
    <ul className="flex flex-col gap-0.5">
      {stages.map((stage) => {
        const urgent = stage.id === "needs_human" && stage.count > 0
        return (
          <li key={stage.id}>
            <SidebarItem
              href={`/board?column=${stage.id}` as Route}
              label={stage.label}
              active={pathname === "/board" && column === stage.id}
              icon={
                <span className={cn("size-1.5 rounded-full", dotClass(stage.id, stage.count))} />
              }
              trailing={
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-medium tabular-nums",
                    urgent ? "bg-danger/15 text-danger" : "bg-white/[0.06] text-text-muted",
                  )}
                >
                  {stage.count}
                  <span className="sr-only">{stage.count === 1 ? " job" : " jobs"}</span>
                </span>
              }
            />
          </li>
        )
      })}
    </ul>
  )
}
