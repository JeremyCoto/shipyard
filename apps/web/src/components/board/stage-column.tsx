import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Hint } from "@/components/ui/hint"

interface StageColumnProps {
  id: string
  label: string
  /** One short line under the title. */
  summary: string
  /** The full explanation, for the tooltip and assistive tech. */
  hint: string
  count: number
  /** Columns that need a person name themselves in red; their cards carry the red edge. */
  urgent?: boolean
  /**
   * The stage's place in the board's shared grid: it takes the grid's rows, so cards line up
   * across stages, and as many tracks as the board gives it. Unset for a column on its own.
   */
  index?: number | undefined
  children: ReactNode
}

/**
 * One board column, separated from its neighbours by a hairline. Only stages with jobs get a
 * column; the empty ones are listed on one line above the board.
 */
export function StageColumn({
  id,
  label,
  summary,
  hint,
  count,
  urgent = false,
  index,
  children,
}: StageColumnProps) {
  const headingId = `column-${id}`
  const alert = urgent && count > 0
  const subgrid = index !== undefined
  return (
    <section
      aria-labelledby={headingId}
      data-stage-index={index}
      className={cn(
        // Columns sit a fixed gap apart with the hairline drawn in the middle of it, so every
        // column, and every card in it, is exactly as wide as the others.
        "relative min-w-0 snap-start pt-4 not-first:before:absolute not-first:before:inset-y-0 not-first:before:-left-3 not-first:before:border-l not-first:before:border-border",
        subgrid
          ? "col-span-(--stage-span) row-span-(--board-rows) grid grid-cols-subgrid grid-rows-subgrid"
          : "flex w-full flex-col gap-3 pb-4",
      )}
    >
      <header className={cn("flex min-w-0 flex-col gap-1 px-1", subgrid && "col-span-full pb-1")}>
        <div className="flex items-center gap-2">
          <h2
            id={headingId}
            className={cn("text-label font-semibold", alert ? "text-danger" : "text-text")}
          >
            {label}
          </h2>
          <Count count={count} alert={alert} />
        </div>
        <Hint label={hint} side="bottom">
          <p className="truncate text-footnote text-text-muted">
            {summary}
            <span className="sr-only">. {hint}</span>
          </p>
        </Hint>
      </header>
      {children}
    </section>
  )
}

function Count({ count, alert }: { count: number; alert: boolean }) {
  return (
    <span
      aria-label={`${String(count)} ${count === 1 ? "job" : "jobs"}`}
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-caption font-medium tabular-nums",
        alert ? "bg-danger/6 text-danger" : "bg-white/[0.06] text-text-muted",
      )}
    >
      {count}
    </span>
  )
}
