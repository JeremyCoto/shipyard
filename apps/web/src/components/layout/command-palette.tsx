"use client"

import { Search } from "lucide-react"
import type { Route } from "next"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { NAV_ITEMS, RESOURCE_LINKS } from "@/lib/nav"
import { whenIdle } from "@/lib/idle"
import { isModShortcut } from "@/lib/keyboard"
import { parseRecents, RECENTS_KEY, rememberPick } from "@/lib/recents"
import type { PaletteAction, SearchEntry } from "@/lib/search"
import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"
import { SIDEBAR_ROW } from "./sidebar-item"

const loadDialog = () => import("./palette-dialog")
const PaletteDialog = dynamic(() => loadDialog().then((m) => m.PaletteDialog), { ssr: false })

/** Holding ⌘, pointing at a trigger or focusing it: load the dialog and the jobs to search. */
function warmSearchIndex(): void {
  void import("./palette-search")
    .then((m) => {
      m.warmSearchIndex()
    })
    .catch(() => undefined)
}

interface PaletteContext {
  open: () => void
  /** True once the ⌘K listener is attached. */
  ready: boolean
}

const Context = createContext<PaletteContext | null>(null)

function usePalette(): PaletteContext {
  const value = useContext(Context)
  if (!value) throw new Error("usePalette must be used inside CommandPaletteProvider")
  return value
}

/** The event the shell listens to for "Toggle the sidebar". */
export const TOGGLE_SIDEBAR_EVENT = "shipyard:toggle-sidebar"

function runAction(action: PaletteAction) {
  if (action === "toggle-sidebar") window.dispatchEvent(new Event(TOGGLE_SIDEBAR_EVENT))
  else void navigator.clipboard.writeText(window.location.href).catch(() => undefined)
}

/** Owns the palette: ⌘K / Ctrl+K toggles it from anywhere, triggers open it. */
export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  // Mounted once its code has loaded, or on the first open if that comes sooner; then kept, so
  // closing it still animates.
  const [wanted, setWanted] = useState(false)
  const [ready, setReady] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Holding ⌘ or Ctrl is the first half of ⌘K: start loading the jobs to search.
      if (event.key === "Meta" || event.key === "Control") warmSearchIndex()
      if (isModShortcut(event, "k")) {
        event.preventDefault()
        setWanted(true)
        setOpen((value) => !value)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    // Deferred so it is not a synchronous state update inside the effect.
    const frame = requestAnimationFrame(() => {
      setReady(true)
    })
    // The dialog's code arrives while the page is idle and the dialog mounts closed, so the
    // first ⌘K opens it at once instead of waiting for a lazy component to resolve.
    const cancelIdle = whenIdle(() => {
      loadDialog()
        .then(() => {
          setWanted(true)
        })
        .catch(() => undefined)
    })
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      cancelAnimationFrame(frame)
      cancelIdle()
    }
  }, [])

  // Opening the palette is intent: warm every page it can jump to.
  useEffect(() => {
    if (!isOpen) return
    for (const item of NAV_ITEMS) router.prefetch(item.href, { kind: "full" })
    for (const link of RESOURCE_LINKS) {
      if (link.kind !== "source") router.prefetch(link.href, { kind: "full" })
    }
  }, [isOpen, router])

  const pick = useCallback(
    (entry: SearchEntry) => {
      if (entry.disabled === true) return
      if (entry.action) {
        setOpen(false)
        runAction(entry.action)
        return
      }
      if (entry.href === "") return
      setOpen(false)
      try {
        window.localStorage.setItem(
          RECENTS_KEY,
          JSON.stringify(
            rememberPick(parseRecents(window.localStorage.getItem(RECENTS_KEY)), entry),
          ),
        )
      } catch {
        // Private browsing can refuse storage; the palette works without recents.
      }
      if (entry.external === true) window.open(entry.href, "_blank", "noopener,noreferrer")
      else router.push(entry.href as Route)
    },
    [router],
  )

  const value = useMemo<PaletteContext>(
    () => ({
      open: () => {
        setWanted(true)
        setOpen(true)
      },
      ready,
    }),
    [ready],
  )

  return (
    <Context.Provider value={value}>
      {children}
      {wanted ? <PaletteDialog open={isOpen} onOpenChange={setOpen} onPick={pick} /> : null}
    </Context.Provider>
  )
}

interface SearchTriggerProps {
  /**
   * "row" sits in the sidebar list; "field" looks like a search input in the top bar; "icon" is
   * the top bar's button on phones and tablets.
   */
  variant: "row" | "field" | "icon"
  className?: string
}

export function SearchTrigger({ variant, className }: SearchTriggerProps) {
  const { open, ready } = usePalette()
  const isRow = variant === "row"
  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={open}
        onPointerEnter={warmSearchIndex}
        onFocus={warmSearchIndex}
        data-palette-trigger={variant}
        data-ready={ready ? "true" : undefined}
        aria-label="Search"
        aria-keyshortcuts="Meta+K Control+K"
        className={cn(
          "flex size-9 touch-target pressable items-center justify-center rounded-lg text-text-muted hover:bg-(--hover-tint) hover:text-text focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none",
          className,
        )}
      >
        <Search aria-hidden className="size-5" />
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={open}
      onPointerEnter={warmSearchIndex}
      onFocus={warmSearchIndex}
      data-palette-trigger={variant}
      data-ready={ready ? "true" : undefined}
      aria-keyshortcuts="Meta+K Control+K"
      className={cn(
        isRow
          ? cn(SIDEBAR_ROW, "text-text-muted hover:bg-white/[0.05] hover:text-text")
          : "group flex h-9 w-60 pressable items-center gap-2 rounded-lg border border-(--hairline-strong) bg-white/[0.03] px-3 text-label text-text-muted hover:bg-white/[0.06] hover:text-text",
        className,
      )}
    >
      <Search aria-hidden className="size-4" />
      <span>Search</span>
      <Kbd
        className={cn(
          "ml-auto text-text-faint",
          isRow ? "hidden group-hover:inline-flex group-focus-visible:inline-flex" : "inline-flex",
        )}
      >
        ⌘K
      </Kbd>
    </button>
  )
}
