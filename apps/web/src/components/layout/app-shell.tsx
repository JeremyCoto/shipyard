"use client"

import { X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react"
import { isModShortcut, isRichTextTarget } from "@/lib/keyboard"
import { cn } from "@/lib/utils"
import { CommandPaletteProvider } from "./command-palette"
import { sidebarCookie } from "./sidebar-state"
import { SiteFooter } from "./site-footer"
import { TopBar } from "./top-bar"

const SIDEBAR_ID = "app-sidebar"

interface AppShellProps {
  /** Sidebar contents; rendered in the desktop rail and the mobile drawer. */
  sidebar: ReactNode
  defaultCollapsed: boolean
  children: ReactNode
}

/**
 * Dashboard frame: a collapsible sidebar beside a sticky top bar and the page. Below `md` the
 * sidebar becomes a drawer. The page scrolls with the window, so browser behaviors
 * (scroll restoration, anchors, find in page) keep working.
 */
export function AppShell({ sidebar, defaultCollapsed, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const toggleSidebar = useCallback(() => {
    setCollapsed((value) => !value)
  }, [])

  useEffect(() => {
    document.cookie = sidebarCookie(collapsed)
  }, [collapsed])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isModShortcut(event, "b") && !isRichTextTarget(event.target)) {
        event.preventDefault()
        toggleSidebar()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [toggleSidebar])

  // Following a link inside the drawer closes it.
  const closeOnLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("a")) setDrawerOpen(false)
  }

  return (
    <CommandPaletteProvider>
      <div className="flex min-h-dvh">
        <aside
          id={SIDEBAR_ID}
          aria-label="Sidebar"
          inert={collapsed}
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 overflow-hidden bg-surface transition-[width] duration-300 ease-in-out motion-reduce:transition-none md:block",
            collapsed ? "w-0" : "w-(--sidebar-width) border-r",
          )}
        >
          <div className="h-full w-(--sidebar-width) p-3">{sidebar}</div>
        </aside>

        <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
            <DialogPrimitive.Content
              onClickCapture={closeOnLink}
              className="fixed inset-y-0 left-0 z-50 w-(--sidebar-width) max-w-[85vw] border-r bg-surface p-3 outline-none md:hidden data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left"
            >
              <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                Pages, board stages and documentation
              </DialogPrimitive.Description>
              <DialogPrimitive.Close
                aria-label="Close navigation"
                className="absolute top-5 right-4 z-10 rounded-md p-1.5 text-text-muted transition-colors hover:bg-white/5 hover:text-text"
              >
                <X aria-hidden className="size-4" />
              </DialogPrimitive.Close>
              {drawerOpen ? sidebar : null}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            sidebarId={SIDEBAR_ID}
            collapsed={collapsed}
            onToggleSidebar={toggleSidebar}
            onOpenDrawer={() => {
              setDrawerOpen(true)
            }}
          />
          {/* At least a screen tall, so the footer never sits in view while content streams in. */}
          <main
            id="main"
            tabIndex={-1}
            className="min-h-[calc(100dvh-var(--topbar-height))] flex-1 outline-none"
          >
            {children}
          </main>
          <SiteFooter />
        </div>
      </div>
    </CommandPaletteProvider>
  )
}
