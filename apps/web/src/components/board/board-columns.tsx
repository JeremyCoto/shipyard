"use client"

import { Inbox } from "lucide-react"
import { LayoutGroup, motion, MotionConfig } from "motion/react"
import type { Route } from "next"
import { JobCard } from "@/components/job/job-card"
import type { BoardColumnId } from "@/lib/stages"
import { BOARD_COLUMNS, STAGE_HINT } from "@/lib/stages"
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
}

/** Cards glide to their new column when a job moves (instantly with reduced motion). */
export function BoardColumns({ groups, now }: BoardColumnsProps) {
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <div
          role="region"
          aria-label="Board columns"
          tabIndex={0}
          className="-mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:-mx-6 sm:px-6"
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
                  <p className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-4 text-2xs text-text-faint">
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
    </MotionConfig>
  )
}
