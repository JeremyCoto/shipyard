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
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface/50 px-6 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-raised text-text-muted">
        <Icon aria-hidden className="size-5" />
      </span>
      <h3 className="text-sm font-semibold text-text">{title}</h3>
      <p className="max-w-sm text-sm text-text-muted">{description}</p>
      {action}
    </div>
  )
}
