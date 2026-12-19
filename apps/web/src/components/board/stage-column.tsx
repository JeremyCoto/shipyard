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
  /** Columns that need a person stand out in red. */
  urgent?: boolean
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
  children,
}: StageColumnProps) {
  const headingId = `column-${id}`
  const alert = urgent && count > 0
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "relative flex w-[min(17rem,80vw)] flex-none snap-start flex-col gap-3 border-l px-3 py-4 first:border-l-0 md:w-auto md:min-w-58 md:flex-1",
        alert && "bg-danger/[0.03]",
      )}
    >
      <header className="flex min-w-0 flex-col gap-1 px-1">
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
