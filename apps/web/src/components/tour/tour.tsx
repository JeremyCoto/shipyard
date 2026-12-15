"use client"

import { ArrowLeft, ArrowRight, X } from "lucide-react"
import type { Route } from "next"
import { usePathname, useRouter } from "next/navigation"
import { Popover } from "radix-ui"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { Button } from "@/components/ui/button"
import { TOUR_STOPS } from "@/lib/tour"

/** How long a stop waits for its page and element before pointing at the page instead. */
const FIND_TIMEOUT_MS = 6000
const ACTIVE_ATTRIBUTE = "data-tour-active"
/** Above this share of the viewport an element counts as tall. */
const TALL_SHARE = 0.6
const TALL_ANCHOR_OFFSET = 48

interface TourContextValue {
  start: () => void
  active: boolean
}

const TourContext = createContext<TourContextValue | null>(null)

export function useTour(): TourContextValue {
  const value = useContext(TourContext)
  if (!value) throw new Error("useTour must be used inside TourProvider")
  return value
}

interface Measurable {
  getBoundingClientRect: () => DOMRect
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/** Space left at the top for the sticky topbar, read from its CSS variable. */
function topInset(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--topbar-height")
  return (Number.parseFloat(value) || 0) * (value.trim().endsWith("rem") ? 16 : 1) + 16
}

/** Brings a stop into view: centred when it fits, its top under the topbar when it is tall. */
function reveal(el: HTMLElement) {
  const rect = el.getBoundingClientRect()
  const inset = topInset()
  const fits = rect.height < (window.innerHeight - inset) * TALL_SHARE
  const top = fits
    ? rect.top + window.scrollY - (window.innerHeight - rect.height) / 2
    : rect.top + window.scrollY - inset
  window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" })
}

/**
 * Where the popover hangs. A short element is pointed at whole; a tall one (the board, a
 * timeline) by a line just inside its visible top, so the popover never lands off screen.
 */
function anchorRect(el: HTMLElement | null): DOMRect {
  if (!el) return new DOMRect(window.innerWidth / 2, topInset(), 0, 0)
  const rect = el.getBoundingClientRect()
  const inset = topInset()
  if (rect.height < (window.innerHeight - inset) * TALL_SHARE) return rect
  const top = Math.max(rect.top, inset) + TALL_ANCHOR_OFFSET
  return new DOMRect(rect.left, top, rect.width, 0)
}

/** Finds the first element a stop points at, waiting a moment for its page to render. */
function findTarget(targets: readonly string[], onFound: (el: HTMLElement | null) => void) {
  const started = performance.now()
  let frame = 0
  const look = () => {
    for (const target of targets) {
      const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`)
      if (el) {
        onFound(el)
        return
      }
    }
    if (performance.now() - started > FIND_TIMEOUT_MS) onFound(null)
    else frame = requestAnimationFrame(look)
  }
  frame = requestAnimationFrame(look)
  return () => {
    cancelAnimationFrame(frame)
  }
}

/**
 * A short guided tour of the product, started only from its button. It walks the pages in
 * order, points at one element per stop and ends with Escape, the close button or Done.
 */
export function TourProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [index, setIndex] = useState<number | null>(null)
  const [paths, setPaths] = useState<readonly string[]>([])
  const [target, setTarget] = useState<HTMLElement | null | undefined>(undefined)
  const anchor = useRef<Measurable | null>(null)
  const next = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  // The stop whose page was already requested: a redirect (/replay → a job) must not loop.
  const navigatedFor = useRef<number | null>(null)

  const stop = index === null ? null : (TOUR_STOPS[index] ?? null)
  const stopPath = index === null ? null : (paths[index] ?? null)

  const end = useCallback(() => {
    navigatedFor.current = null
    setIndex(null)
    setTarget(undefined)
    const back = returnFocus.current
    if (back?.isConnected) back.focus()
  }, [])

  const goTo = useCallback((to: number) => {
    const destination = TOUR_STOPS[to]
    if (!destination) return
    const path =
      typeof destination.path === "string" ? destination.path : destination.path(document)
    // A stop whose page cannot be found (no job yet) is skipped.
    if (path === null) {
      setIndex(null)
      return
    }
    setPaths((current) => {
      const copy = [...current]
      copy[to] = path
      return copy
    })
    setTarget(undefined)
    navigatedFor.current = null
    setIndex(to)
  }, [])

  const start = useCallback(() => {
    returnFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    goTo(0)
  }, [goTo])

  // Open the stop's page if needed, then find its element and bring it into view.
  useEffect(() => {
    if (!stop || stopPath === null) return
    if (pathname !== stopPath && navigatedFor.current !== index) {
      navigatedFor.current = index
      router.push(stopPath as Route)
      return
    }
    return findTarget(stop.targets, (el) => {
      if (el) {
        reveal(el)
        el.setAttribute(ACTIVE_ATTRIBUTE, "")
      }
      anchor.current = { getBoundingClientRect: () => anchorRect(el) }
      setTarget(el)
    })
  }, [stop, stopPath, index, pathname, router])

  useEffect(() => {
    if (!target) return
    return () => {
      target.removeAttribute(ACTIVE_ATTRIBUTE)
    }
  }, [target])

  const value = useMemo(() => ({ start, active: index !== null }), [start, index])
  const last = TOUR_STOPS.length - 1
  const open = stop !== null && target !== undefined

  return (
    <TourContext.Provider value={value}>
      {children}
      <Popover.Root
        open={open}
        onOpenChange={(isOpen) => {
          if (!isOpen) end()
        }}
      >
        <Popover.Anchor virtualRef={anchor} />
        <Popover.Portal>
          <Popover.Content
            side="bottom"
            align="center"
            sideOffset={12}
            collisionPadding={16}
            updatePositionStrategy="always"
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              next.current?.focus()
            }}
            // Clicking the page keeps the tour; Escape or the close button ends it.
            onInteractOutside={(event) => {
              event.preventDefault()
            }}
            className="z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 rounded-2xl border border-(--hairline-strong) bg-raised p-4 shadow-overlay outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95"
          >
            {stop ? (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <p className="font-mono text-caption text-text-muted tabular-nums">
                      Tour · {(index ?? 0) + 1} of {TOUR_STOPS.length}
                    </p>
                    <Popover.Title className="text-label font-semibold text-text">
                      {stop.title}
                    </Popover.Title>
                  </div>
                  <Popover.Close asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="End the tour"
                      className="-mt-1 -mr-1"
                    >
                      <X aria-hidden />
                    </Button>
                  </Popover.Close>
                </div>
                <Popover.Description className="text-footnote text-pretty text-text-muted">
                  {stop.body}
                </Popover.Description>
                <div className="flex items-center justify-between gap-2">
                  <div aria-hidden className="flex gap-1">
                    {TOUR_STOPS.map((s, i) => (
                      <span
                        key={s.id}
                        className={
                          i === index
                            ? "h-1 w-4 rounded-full bg-accent"
                            : "h-1 w-1 rounded-full bg-text-faint/60"
                        }
                      />
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {index !== null && index > 0 ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          goTo(index - 1)
                        }}
                      >
                        <ArrowLeft aria-hidden />
                        Back
                      </Button>
                    ) : null}
                    <Button
                      ref={next}
                      size="sm"
                      onClick={() => {
                        if (index === null || index >= last) end()
                        else goTo(index + 1)
                      }}
                    >
                      {index === last ? "Done" : "Next"}
                      {index === last ? null : <ArrowRight aria-hidden />}
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </TourContext.Provider>
  )
}
