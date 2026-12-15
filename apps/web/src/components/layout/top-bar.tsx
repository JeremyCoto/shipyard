"use client"

import { ChevronRight, Menu, PanelLeft } from "lucide-react"
import { usePathname } from "next/navigation"
import { Fragment } from "react"
import { LiveUpdates } from "@/components/live/live-updates"
import { breadcrumbsFor } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { SearchTrigger } from "./command-palette"
import { IntentLink } from "./intent-link"

interface TopBarProps {
  sidebarId: string
  collapsed: boolean
  onToggleSidebar: () => void
  onOpenDrawer: () => void
}

const ICON_BUTTON =
  "pressable touch-target size-9 items-center justify-center rounded-lg text-text-muted hover:bg-white/[0.06] hover:text-text"

export function TopBar({ sidebarId, collapsed, onToggleSidebar, onOpenDrawer }: TopBarProps) {
  const crumbs = breadcrumbsFor(usePathname())
  return (
    <header className="sticky top-0 z-30 flex h-(--topbar-height) shrink-0 items-center gap-2 border-b glass px-2 sm:px-4">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-controls={sidebarId}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
        aria-keyshortcuts="Meta+B Control+B"
        className={cn(ICON_BUTTON, "hidden md:flex")}
      >
        <PanelLeft aria-hidden className="size-5" />
      </button>
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label="Open navigation"
        className={cn(ICON_BUTTON, "flex md:hidden")}
      >
        <Menu aria-hidden className="size-5" />
      </button>

      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-2 pl-1 text-label text-text-muted">
          <li className="hidden sm:block">
            <IntentLink
              href="/"
              className="inline-flex touch-target items-center rounded-sm hover:text-text"
            >
              Shipyard
            </IntentLink>
          </li>
          {crumbs.map((crumb, index) => (
            <Fragment key={`${crumb.label}-${String(index)}`}>
              <li aria-hidden className={cn("text-text-faint", index === 0 && "hidden sm:block")}>
                <ChevronRight className="size-4" />
              </li>
              {/* Links keep their width; only the current page's label truncates. */}
              <li className={crumb.href ? "shrink-0" : "min-w-0"}>
                {crumb.href ? (
                  <IntentLink
                    href={crumb.href}
                    className="inline-flex touch-target items-center rounded-sm whitespace-nowrap hover:text-text"
                  >
                    {crumb.label}
                  </IntentLink>
                ) : (
                  <span
                    aria-current="page"
                    className={cn(
                      "block truncate font-medium text-text",
                      crumb.mono && "font-mono text-footnote",
                    )}
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
            </Fragment>
          ))}
        </ol>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <LiveUpdates />
        <SearchTrigger variant="field" className="hidden lg:flex" />
      </div>
    </header>
  )
}
