"use client"

import { LayoutGroup, motion, MotionConfig } from "motion/react"
import type { Route } from "next"
import { JobCard } from "@/components/job/job-card"
import { edgeMask, useScrollEdges } from "@/hooks/use-scroll-edges"
import { BOARD_COLUMNS, COLUMN_COPY, type BoardColumnId } from "@/lib/stages"
import type { JobCardView } from "@/lib/view-models"
import { useBoardScroll } from "./board-scroll"
import { StageColumn } from "./stage-column"

interface BoardColumnsProps {
  groups: Record<BoardColumnId, JobCardView[]>
  /** The columns to draw, in pipeline order: the ones with jobs. */
  columns: readonly BoardColumnId[]
  /** Server render time, so the elapsed counters match between server and client. */
  now: Date
}

/**
 * The kanban: columns run the full height left under the toolbar and scroll sideways edge to
 * edge when they do not all fit; the toolbar holds the arrows. Cards glide to their new
 * column when a job moves (instantly with reduced motion).
 */
export function BoardColumns({ groups, columns, now }: BoardColumnsProps) {
  const own = useScrollEdges<HTMLDivElement>()
  const { ref, edges } = useBoardScroll() ?? own
  const mask = edgeMask(edges)

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div
          ref={ref}
          role="region"
          aria-label="Board columns"
          data-tour="board"
          data-board
          tabIndex={0}
          style={{ maskImage: mask, WebkitMaskImage: mask }}
          className="relative flex min-h-96 flex-1 snap-x scroll-px-4 overflow-x-auto overscroll-x-contain gutter-x outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:scroll-px-6 lg:scroll-px-8"
        >
          {BOARD_COLUMNS.filter((c) => columns.includes(c.id)).map((column) => {
            const jobs = groups[column.id]
            const copy = COLUMN_COPY[column.id]
            return (
              <StageColumn
                key={column.id}
                id={column.id}
                label={column.label}
                summary={copy.summary}
                hint={copy.hint}
                count={jobs.length}
                urgent={column.id === "needs_human"}
              >
                {/* A wide column, such as a filtered one, lays its cards out in a grid. */}
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] content-start gap-2">
                  {jobs.map((job) => (
                    <motion.li
                      key={job.id}
                      layoutId={job.id}
                      layout="position"
                      transition={{ type: "spring", stiffness: 420, damping: 38 }}
                    >
                      <JobCard job={job} now={now} href={`/jobs/${job.slug}` as Route} />
                    </motion.li>
                  ))}
                </ul>
              </StageColumn>
            )
          })}
        </div>
      </LayoutGroup>
    </MotionConfig>
  )
}
