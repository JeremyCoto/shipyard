import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  /** What will happen here, and what the visitor can do now. */
  description: string
  action?: ReactNode
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-(--hairline-strong) bg-white/[0.02] px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-raised text-text-muted shadow-card">
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="text-headline text-text">{title}</h3>
        <p className="max-w-sm text-body text-pretty text-text-muted">{description}</p>
      </div>
      {action}
    </div>
  )
}
