"use client"

import { ChevronLeft, ChevronRight, Inbox } from "lucide-react"
import { LayoutGroup, motion, MotionConfig } from "motion/react"
import type { Route } from "next"
import type { ReactNode } from "react"
import { JobCard } from "@/components/job/job-card"
import { edgeMask, useScrollEdges } from "@/hooks/use-scroll-edges"
import type { BoardColumnId } from "@/lib/stages"
import { BOARD_COLUMNS, STAGE_HINT } from "@/lib/stages"
import { cn } from "@/lib/utils"
import type { JobCardView } from "@/lib/view-models"
import { StageColumn } from "./stage-column"

const COLUMN_HINT: Record<BoardColumnId, string> = {
  intake: STAGE_HINT.intake,
  spec: STAGE_HINT.spec,
  build: STAGE_HINT.build,
  gate: STAGE_HINT.gate,
  review: STAGE_HINT.review,
  approve: STAGE_HINT.approve,
  needs_human: STAGE_HINT.needs_human,
  done: "Merged or rejected. The end of the line.",
}

interface BoardColumnsProps {
  groups: Record<BoardColumnId, JobCardView[]>
  /** Server render time, so the elapsed counters match between server and client. */
  now: Date
  /** Shown at the start of the toolbar, e.g. how many jobs are visible. */
  summary: ReactNode
}

/**
 * The columns scroll sideways edge to edge of the content area, so nothing is clipped
 * mid-page; faded edges and the arrow buttons show when there is more to see.
 * Cards glide to their new column when a job moves (instantly with reduced motion).
 */
export function BoardColumns({ groups, now, summary }: BoardColumnsProps) {
  const { ref, edges, scrollByPage } = useScrollEdges<HTMLDivElement>()
  const mask = edgeMask(edges)

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          {summary}
          <div className="flex items-center gap-1">
            <ScrollButton
              label="Scroll columns left"
              disabled={!edges.left}
              onClick={() => {
                scrollByPage(-1)
              }}
            >
              <ChevronLeft aria-hidden className="size-4" />
            </ScrollButton>
            <ScrollButton
              label="Scroll columns right"
              disabled={!edges.right}
              onClick={() => {
                scrollByPage(1)
              }}
            >
              <ChevronRight aria-hidden className="size-4" />
            </ScrollButton>
          </div>
        </div>
        <LayoutGroup>
          <div
            ref={ref}
            role="region"
            aria-label="Board columns"
            tabIndex={0}
            style={{ maskImage: mask, WebkitMaskImage: mask }}
            className="-mx-4 flex snap-x scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8"
          >
            {BOARD_COLUMNS.map((column) => {
              const jobs = groups[column.id]
              return (
                <StageColumn
                  key={column.id}
                  id={column.id}
                  label={column.label}
                  hint={COLUMN_HINT[column.id]}
                  count={jobs.length}
                  urgent={column.id === "needs_human"}
                >
                  {jobs.length === 0 ? (
                    <p className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-4 text-2xs text-text-faint">
                      <Inbox aria-hidden className="size-3.5" />
                      No jobs here
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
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
                  )}
                </StageColumn>
              )
            })}
          </div>
        </LayoutGroup>
      </div>
    </MotionConfig>
  )
}

interface ScrollButtonProps {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}

function ScrollButton({ label, disabled, onClick, children }: ScrollButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-md border bg-surface text-text-muted transition-colors",
        "hover:bg-raised hover:text-text disabled:pointer-events-none disabled:opacity-40",
      )}
    >
      {children}
    </button>
  )
}
