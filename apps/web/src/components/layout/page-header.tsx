import type { ReactNode } from "react"

interface PageHeaderProps {
  /** A short label above the title, such as a record number. */
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /** One h1 per page; sections inside a page use h2. */
  level?: 1 | 2
}

export function PageHeader({ eyebrow, title, description, actions, level = 1 }: PageHeaderProps) {
  const Heading = level === 1 ? "h1" : "h2"
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex max-w-3xl flex-col gap-2">
        {eyebrow ? <p className="font-mono text-footnote text-text-muted">{eyebrow}</p> : null}
        <Heading className="text-title-2 text-balance text-text sm:text-title">{title}</Heading>
        {description ? (
          <p className="text-body text-pretty text-text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
