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

/** Graphite: an empty stage is a ring, a busy one a dot; only waiting people are red. */
function dotClass(id: BoardColumnId, count: number): string {
  if (count === 0) return "border border-text-faint"
  if (id === "needs_human") return "bg-danger"
  return "bg-text-muted"
}

/** One row per board column, with how many jobs sit there right now. */
export function SidebarStageLinks({ stages }: { stages: readonly StageCount[] }) {
  const pathname = usePathname()
  const column = useSearchParams().get("column")
  return (
    <ul className="flex flex-col gap-1">
      {stages.map((stage) => {
        const urgent = stage.id === "needs_human" && stage.count > 0
        return (
          <li key={stage.id}>
            <SidebarItem
              href={`/board?column=${stage.id}` as Route}
              label={stage.label}
              active={pathname === "/board" && column === stage.id}
              icon={<span className={cn("size-2 rounded-full", dotClass(stage.id, stage.count))} />}
              trailing={
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-caption font-medium tabular-nums",
                    urgent ? "bg-danger/6 text-danger" : "bg-white/[0.06] text-text-muted",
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
