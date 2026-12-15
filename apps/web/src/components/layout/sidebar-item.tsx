import type { Route } from "next"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { IntentLink } from "./intent-link"

/** Row styling shared by every sidebar entry, so they line up exactly. */
export const SIDEBAR_ROW =
  "group pressable touch-target flex h-9 w-full items-center gap-3 rounded-lg px-3 text-label select-none"

const ROW_IDLE = "text-text-muted hover:bg-white/[0.05] hover:text-text"
const ROW_ACTIVE = "bg-white/[0.08] font-medium text-text shadow-card"

interface SidebarItemProps {
  href: Route
  label: string
  /** A decorative 16px glyph (icon or status dot). */
  icon: ReactNode
  active: boolean
  /** Shown at the end of the row, e.g. a count. */
  trailing?: ReactNode
}

export function SidebarItem({ href, label, icon, active, trailing }: SidebarItemProps) {
  return (
    <IntentLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(SIDEBAR_ROW, active ? ROW_ACTIVE : ROW_IDLE)}
    >
      <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
        {icon}
      </span>
      <span className="truncate">{label}</span>
      {trailing ? <span className="ml-auto flex items-center">{trailing}</span> : null}
    </IntentLink>
  )
}

export function SidebarSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <h2 className="mb-1 px-3 text-caption font-semibold tracking-wider text-text-faint uppercase">
        {title}
      </h2>
      {children}
    </section>
  )
}
