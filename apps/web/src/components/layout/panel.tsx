import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface PanelProps {
  /** Heading text; with `titleId` it also labels the section. */
  title?: ReactNode
  titleId?: string
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  /** Lets lists and tables run edge to edge of the card. */
  flush?: boolean
}

/** A titled card: the building block of every dashboard page. */
export function Panel({
  title,
  titleId,
  description,
  actions,
  children,
  className,
  bodyClassName,
  flush = false,
}: PanelProps) {
  const hasHeader = Boolean(title ?? actions)
  return (
    <section
      aria-labelledby={titleId}
      className={cn("rounded-xl border bg-surface shadow-raised", className)}
    >
      {hasHeader ? (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 flex-col gap-0.5">
            {title ? (
              <h2 id={titleId} className="text-sm font-semibold text-text">
                {title}
              </h2>
            ) : null}
            {description ? <p className="text-xs text-text-muted">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn(!flush && "p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  )
}
