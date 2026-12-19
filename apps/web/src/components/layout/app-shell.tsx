"use client"

import { X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from "react"
import { isModShortcut, isRichTextTarget } from "@/lib/keyboard"
import { cn } from "@/lib/utils"
import { TourProvider } from "@/components/tour/tour"
import { CommandPaletteProvider, TOGGLE_SIDEBAR_EVENT } from "./command-palette"
import { sidebarCookie } from "./sidebar-state"
import { SiteFooter } from "./site-footer"
import { MENU_BUTTON_ID, TopBar } from "./top-bar"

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
    // From the palette: on a phone the sidebar is the drawer, so the action opens that.
    const onToggle = () => {
      if (window.matchMedia("(min-width: 48rem)").matches) toggleSidebar()
      else setDrawerOpen(true)
    }
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener(TOGGLE_SIDEBAR_EVENT, onToggle)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener(TOGGLE_SIDEBAR_EVENT, onToggle)
    }
  }, [toggleSidebar])

  // Following a link inside the drawer closes it.
  const closeOnLink = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("a")) setDrawerOpen(false)
  }

  const swipeToClose = useSwipeRight(() => {
    setDrawerOpen(false)
  })

  return (
    <CommandPaletteProvider>
      <TourProvider>
        <div className="flex min-h-dvh">
          <aside
            id={SIDEBAR_ID}
            aria-label="Sidebar"
            inert={collapsed}
            className={cn(
              "sticky top-0 z-20 hidden h-dvh shrink-0 overflow-hidden glass transition-[width] duration-300 motion-reduce:transition-none md:block",
              collapsed ? "w-0 border-r-0" : "w-(--sidebar-width) border-r",
            )}
          >
            <div className="h-full w-(--sidebar-width) p-4">{sidebar}</div>
          </aside>

          <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm motion-reduce:animate-none md:hidden data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
              <DialogPrimitive.Content
                onClickCapture={closeOnLink}
                {...swipeToClose}
                // The menu button is not a Radix trigger, so focus is handed back by hand.
                onCloseAutoFocus={(event) => {
                  event.preventDefault()
                  document.getElementById(MENU_BUTTON_ID)?.focus()
                }}
                className="fixed inset-y-0 right-0 z-50 w-(--sidebar-width) max-w-[85vw] touch-pan-y border-l glass bg-(--bar-bg) p-4 shadow-overlay outline-none motion-reduce:animate-none md:hidden data-open:animate-in data-open:duration-300 data-open:ease-(--ease-spring) data-open:slide-in-from-right data-closed:animate-out data-closed:duration-200 data-closed:slide-out-to-right"
              >
                <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">
                  Pages, board stages and documentation
                </DialogPrimitive.Description>
                <DialogPrimitive.Close
                  aria-label="Close navigation"
                  className="absolute top-6 right-4 z-10 flex size-9 touch-target pressable items-center justify-center rounded-lg text-text-muted hover:bg-white/[0.06] hover:text-text"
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
              className="flex min-h-[calc(100dvh-var(--topbar-height))] flex-1 flex-col outline-none"
            >
              {children}
            </main>
            <SiteFooter />
          </div>
        </div>
      </TourProvider>
    </CommandPaletteProvider>
  )
}

const SWIPE_CLOSE_PX = 64

/** A rightward swipe across the drawer, which opens from the right, closes it. */
function useSwipeRight(onSwipe: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (event: TouchEvent<HTMLDivElement>) => {
      const touch = event.touches[0]
      start.current = touch ? { x: touch.clientX, y: touch.clientY } : null
    },
    onTouchEnd: (event: TouchEvent<HTMLDivElement>) => {
      const from = start.current
      const touch = event.changedTouches[0]
      start.current = null
      if (!from || !touch) return
      const dx = touch.clientX - from.x
      // Mostly sideways, far enough: a vertical scroll never closes the menu.
      if (dx > SWIPE_CLOSE_PX && Math.abs(touch.clientY - from.y) < dx / 2) onSwipe()
    },
  }
}
