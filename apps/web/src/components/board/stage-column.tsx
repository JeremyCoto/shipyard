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
        "flex w-[min(18rem,82vw)] shrink-0 snap-start flex-col gap-4 rounded-2xl border bg-surface p-4 shadow-panel md:w-72",
        urgent && count > 0 && "border-danger/30 bg-danger/[0.04]",
      )}
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2
            id={headingId}
            className={cn(
              "text-label font-semibold",
              urgent && count > 0 ? "text-danger" : "text-text",
            )}
          >
            {label}
          </h2>
          <span
            aria-label={`${String(count)} jobs`}
            className={cn(
              "flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-caption font-medium tabular-nums",
              urgent && count > 0 ? "bg-danger/6 text-danger" : "bg-white/[0.06] text-text-muted",
            )}
          >
            {count}
          </span>
        </div>
        <p className="text-footnote text-pretty text-text-muted">{hint}</p>
      </header>
      {/* A long column scrolls on its own, so one busy stage never stretches the whole page. */}
      <div className="-mx-1 flex max-h-[min(40rem,70dvh)] [scrollbar-width:thin] flex-col gap-2 overflow-y-auto overscroll-y-contain px-1 pb-1">
        {children}
      </div>
    </section>
  )
}
