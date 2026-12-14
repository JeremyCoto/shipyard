import type { ReactNode } from "react"

interface PageHeaderProps {
  eyebrow?: string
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
        {eyebrow ? <p className="font-mono text-xs text-text-muted">{eyebrow}</p> : null}
        <Heading className="text-2xl font-semibold tracking-tight text-balance text-text sm:text-3xl">
          {title}
        </Heading>
        {description ? (
          <p className="text-sm text-pretty text-text-muted sm:text-base">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
