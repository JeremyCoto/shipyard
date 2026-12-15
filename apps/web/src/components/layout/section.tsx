import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface SectionProps {
  /** Heading text; with `titleId` it also names the section for assistive tech. */
  title?: ReactNode
  titleId?: string
  /** One short line beside the title. */
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  /** Lets rows, tables and scrollers run to the band's edges and keep the gutter themselves. */
  flush?: boolean
  /** Puts the band on the dotted canvas used behind diagrams. */
  canvas?: boolean
  /** Names the band as a stop of the guided tour. */
  tourId?: string
}

/**
 * A full-width band: no card, just a hairline below it, a small title and measured space.
 * Bands stack inside `PageContainer`; the last one leaves the edge to the footer.
 */
export function Section({
  title,
  titleId,
  description,
  actions,
  children,
  className,
  bodyClassName,
  flush = false,
  canvas = false,
  tourId,
}: SectionProps) {
  const hasHeader = Boolean(title ?? actions)
  return (
    <section
      aria-labelledby={titleId}
      data-tour={tourId}
      className={cn("border-b last:border-b-0", canvas && "canvas-dots", className)}
    >
      {hasHeader ? (
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 gutter-x pt-4">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            {title ? (
              <h2 id={titleId} className="text-label font-semibold text-text">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="text-footnote text-pretty text-text-muted">{description}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
          ) : null}
        </header>
      ) : null}
      <div
        className={cn(
          !flush && "gutter-x",
          hasHeader ? "pt-2 pb-6 lg:pb-8" : "py-6 lg:py-8",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </section>
  )
}
