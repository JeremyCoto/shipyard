import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface StageColumnProps {
  id: string
  label: string
  hint: string
  count: number
  /** Columns that need a person stand out in red. */
  urgent?: boolean
  children: ReactNode
}

export function StageColumn({
  id,
  label,
  hint,
  count,
  urgent = false,
  children,
}: StageColumnProps) {
  const headingId = `column-${id}`
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex w-[min(18rem,82vw)] shrink-0 snap-start flex-col gap-3 rounded-xl border bg-surface p-3 shadow-raised md:w-72",
        urgent && count > 0 && "border-danger/40 bg-danger/[0.04]",
      )}
    >
      <header className="flex items-center gap-2 px-1">
        <h2
          id={headingId}
          className={cn("text-sm font-semibold", urgent && count > 0 ? "text-danger" : "text-text")}
        >
          {label}
        </h2>
        <span
          aria-label={`${String(count)} jobs`}
          className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/[0.06] px-1.5 font-mono text-[10px] font-medium text-text-muted tabular-nums"
        >
          {count}
        </span>
      </header>
      <p className="px-1 text-2xs text-text-muted">{hint}</p>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}
