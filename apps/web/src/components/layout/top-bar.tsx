"use client"

import { Menu, PanelLeft } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"
import { LiveUpdates } from "@/components/live/live-updates"
import { breadcrumbsFor } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { SearchTrigger } from "./command-palette"

interface TopBarProps {
  sidebarId: string
  collapsed: boolean
  onToggleSidebar: () => void
  onOpenDrawer: () => void
}

const ICON_BUTTON =
  "rounded-md p-1.5 text-text-muted transition-colors hover:bg-white/5 hover:text-text"

export function TopBar({ sidebarId, collapsed, onToggleSidebar, onOpenDrawer }: TopBarProps) {
  const crumbs = breadcrumbsFor(usePathname())
  return (
    <header className="sticky top-0 z-30 flex h-(--topbar-height) shrink-0 items-center gap-3 border-b glass px-3 sm:px-4">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-controls={sidebarId}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
        aria-keyshortcuts="Meta+B Control+B"
        className={cn(ICON_BUTTON, "hidden md:inline-flex")}
      >
        <PanelLeft aria-hidden className="size-[18px]" />
      </button>
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label="Open navigation"
        className={cn(ICON_BUTTON, "md:hidden")}
      >
        <Menu aria-hidden className="size-[18px]" />
      </button>

      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-2 text-sm text-text-muted">
          <li className="hidden sm:block">
            <Link href="/" className="rounded hover:text-text">
              Shipyard
            </Link>
          </li>
          {crumbs.map((crumb, index) => (
            <Fragment key={`${crumb.label}-${String(index)}`}>
              <li aria-hidden className={cn("text-text-faint", index === 0 && "hidden sm:block")}>
                /
              </li>
              <li className="min-w-0">
                {crumb.href ? (
                  <Link href={crumb.href} className="truncate rounded hover:text-text">
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current="page"
                    className={cn(
                      "block truncate font-medium text-text",
                      crumb.mono && "font-mono text-xs",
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
