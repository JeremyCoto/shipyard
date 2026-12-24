"use client"

import { LayoutGroup, motion, MotionConfig } from "motion/react"
import type { Route } from "next"
import { JobCard } from "@/components/job/job-card"
import { edgeMask, useScrollEdges } from "@/hooks/use-scroll-edges"
import { boardTrackCss } from "@/lib/board-tracks"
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
  const shown = BOARD_COLUMNS.filter((c) => columns.includes(c.id))
  // One grid for the whole board: every stage spans the same rows, a header and one row per
  // card. The card rows are 1fr in a grid of no set height, which the browser resolves to the
  // tallest card's height: every card on the board ends up exactly the same size. On a wide
  // board a stage spans several tracks, so its cards sit side by side instead of stretching
  // (see board-tracks). A single column, such as a filtered one, lays its cards out in a grid
  // of its own by the same rule; its 14rem minimum puts two cards side by side on any screen
  // from 768px up, so none grows past ~340px.
  const single = shown.length === 1
  const layoutCss = single
    ? null
    : boardTrackCss(
        "board",
        shown.map((c) => groups[c.id].length),
      )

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
          className="@container/board relative flex min-h-96 flex-1 snap-x scroll-px-(--gutter) flex-col overflow-x-auto overscroll-x-contain gutter-x outline-none [--board-col:min(17rem,80vw)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:[--board-col:14.5rem]"
        >
          {/* min-w-min: when the columns do not fit, the grid itself grows, so the gutter stays
              at the far end of the scroll. */}
          {layoutCss ? <style>{layoutCss}</style> : null}
          <div
            data-board-grid={single ? undefined : ""}
            className={
              single
                ? "flex min-w-min"
                : "grid min-w-min grid-rows-[auto_repeat(var(--board-cards),minmax(0,1fr))] gap-x-6 gap-y-2"
            }
          >
            {shown.map((column, index) => {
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
                  index={single ? undefined : index}
                >
                  <ul
                    className={
                      single
                        ? "grid auto-rows-fr grid-cols-[repeat(auto-fill,minmax(min(14rem,100%),1fr))] content-start gap-2"
                        : "col-span-full row-span-(--board-cards) grid grid-cols-subgrid grid-rows-subgrid"
                    }
                  >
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
          {/* The column hairlines run on to the bottom of the screen under the cards. */}
          {single ? null : (
            <div aria-hidden data-board-grid="" className="grid min-h-4 min-w-min flex-1 gap-x-6">
              {shown.map((column, index) => (
                <div
                  key={column.id}
                  data-stage-index={index}
                  className="relative col-span-(--stage-span) not-first:before:absolute not-first:before:inset-y-0 not-first:before:-left-3 not-first:before:border-l not-first:before:border-border"
                />
              ))}
            </div>
          )}
        </div>
      </LayoutGroup>
    </MotionConfig>
  )
}
