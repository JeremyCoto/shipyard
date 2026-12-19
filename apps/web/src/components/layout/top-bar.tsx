"use client"

import { ChevronRight, Menu, PanelLeft } from "lucide-react"
import { usePathname } from "next/navigation"
import { Fragment, useEffect, useState } from "react"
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

/** The phone menu button, where focus returns when the drawer closes. */
export const MENU_BUTTON_ID = "open-navigation"

export function TopBar({ sidebarId, collapsed, onToggleSidebar, onOpenDrawer }: TopBarProps) {
  const crumbs = breadcrumbsFor(usePathname())
  const scrolled = useScrolled()
  return (
    <header
      data-topbar
      data-scrolled={scrolled ? "" : undefined}
      className="sticky top-0 z-30 flex h-(--topbar-height) shrink-0 items-center gap-2 glass-bar gutter-x"
    >
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-controls={sidebarId}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
        aria-keyshortcuts="Meta+B Control+B"
        // The glyph, not the button's box, lines up with the page's text edge.
        className={cn(ICON_BUTTON, "-ml-2 hidden md:flex")}
      >
        <PanelLeft aria-hidden className="size-5" />
      </button>
      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-2 text-label text-text-muted md:pl-1">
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
        <SearchTrigger variant="icon" className="lg:hidden" />
        {/* Phones: the menu sits top right, where the drawer slides in from. */}
        <button
          type="button"
          onClick={onOpenDrawer}
          id={MENU_BUTTON_ID}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          className={cn(ICON_BUTTON, "-mr-2 flex md:hidden")}
        >
          <Menu aria-hidden className="size-5" />
        </button>
      </div>
    </header>
  )
}

/** Whether the page has scrolled under the bar, which is when its hairline appears. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 0)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => {
      window.removeEventListener("scroll", update)
    }
  }, [])
  return scrolled
}
