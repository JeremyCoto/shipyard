import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

interface EmptyStateProps {
  /** The title's heading level: 1 when the state is the whole page, 2 or 3 inside one. */
  headingLevel?: 1 | 2 | 3
  icon: LucideIcon
  title: string
  /** What will happen here, and what the visitor can do now. */
  description: string
  action?: ReactNode
  /** `inline` sits inside a band without a frame; `boxed` stands on its own. */
  variant?: "boxed" | "inline"
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  variant = "boxed",
  headingLevel = 3,
}: EmptyStateProps) {
  const Heading = `h${String(headingLevel)}` as "h1" | "h2" | "h3"
  if (variant === "inline") {
    return (
      <div className="flex items-start gap-4 py-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-raised text-text-muted shadow-card">
          <Icon aria-hidden className="size-4" />
        </span>
        <div className="flex min-w-0 flex-col items-start gap-3">
          <div className="flex flex-col gap-1">
            <Heading className="text-label font-semibold text-text">{title}</Heading>
            <p className="text-label text-pretty text-text-muted">{description}</p>
          </div>
          {action}
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-(--hairline-strong) bg-white/[0.02] px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-raised text-text-muted shadow-card">
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <Heading className="text-headline text-text">{title}</Heading>
        <p className="max-w-sm text-body text-pretty text-text-muted">{description}</p>
      </div>
      {action}
    </div>
  )
}
