import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface PageHeaderProps {
  /** A short label above the title, such as a record number. */
  eyebrow?: ReactNode
  title: ReactNode
  /** One line: what the page is for. */
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

/** The compact band every page opens with: title, one line of context, and its actions. */
export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 border-b gutter-x py-6 md:flex-row md:items-center md:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? <div className="flex flex-wrap items-center gap-2">{eyebrow}</div> : null}
        <h1 className="text-heading text-balance text-text">{title}</h1>
        {description ? (
          <p className="max-w-[80ch] text-label text-pretty text-text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
