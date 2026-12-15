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
      className={cn("rounded-2xl border bg-surface shadow-panel", className)}
    >
      {hasHeader ? (
        <header className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-1">
            {title ? (
              <h2 id={titleId} className="text-headline text-text">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="text-label text-pretty text-text-muted">{description}</p>
            ) : null}
          </div>
          {/* ml-auto keeps actions on the right edge even when they wrap below the title. */}
          {actions ? (
            <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
          ) : null}
        </header>
      ) : null}
      <div className={cn(!flush && "p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  )
}
