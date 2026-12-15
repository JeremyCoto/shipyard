"use client"

import { ArrowRight, ArrowUpRight, Columns3, FileText, Search } from "lucide-react"
import type { Route } from "next"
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
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import { NAV_ITEMS, RESOURCE_LINKS, SOURCE_UNAVAILABLE } from "@/lib/nav"
import { BOARD_COLUMNS } from "@/lib/stages"
import { isModShortcut } from "@/lib/keyboard"
import { cn } from "@/lib/utils"
import { SIDEBAR_ROW } from "./sidebar-item"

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

/** Owns the palette: ⌘K / Ctrl+K toggles it from anywhere, triggers open it. */
export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isModShortcut(event, "k")) {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    // Deferred so it is not a synchronous state update inside the effect.
    const frame = requestAnimationFrame(() => {
      setReady(true)
    })
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      cancelAnimationFrame(frame)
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

  const go = useCallback((action: () => void) => {
    setOpen(false)
    action()
  }, [])

  const value = useMemo<PaletteContext>(
    () => ({
      open: () => {
        setOpen(true)
      },
      ready,
    }),
    [ready],
  )

  return (
    <Context.Provider value={value}>
      {children}
      <CommandDialog
        open={isOpen}
        onOpenChange={setOpen}
        title="Command palette"
        description="Jump to a page, a stage of the board or the docs"
      >
        <Command>
          <CommandInput placeholder="Where to?" />
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup heading="Pages">
              {NAV_ITEMS.map((item) => (
                <CommandItem
                  key={item.href}
                  value={`${item.label} ${item.description}`}
                  onSelect={() => {
                    go(() => {
                      router.push(item.href)
                    })
                  }}
                >
                  <ArrowRight aria-hidden />
                  {item.label}
                  <CommandShortcut>{item.description}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Board stages">
              {BOARD_COLUMNS.map((column) => (
                <CommandItem
                  key={column.id}
                  value={`stage ${column.label}`}
                  onSelect={() => {
                    go(() => {
                      router.push(`/board?column=${column.id}` as Route)
                    })
                  }}
                >
                  <Columns3 aria-hidden />
                  {column.label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Docs">
              {RESOURCE_LINKS.map((link) =>
                link.kind === "source" ? (
                  <CommandItem
                    key={link.kind}
                    value={`${link.label} GitHub repository`}
                    disabled={link.href === null}
                    onSelect={() => {
                      const href = link.href
                      if (href === null) return
                      go(() => {
                        window.open(href, "_blank", "noopener,noreferrer")
                      })
                    }}
                  >
                    <ArrowUpRight aria-hidden />
                    {link.label}
                    {link.href === null ? (
                      <CommandShortcut>{SOURCE_UNAVAILABLE}</CommandShortcut>
                    ) : null}
                  </CommandItem>
                ) : (
                  <CommandItem
                    key={link.kind}
                    value={`${link.label} docs`}
                    onSelect={() => {
                      go(() => {
                        router.push(link.href)
                      })
                    }}
                  >
                    <FileText aria-hidden />
                    {link.label}
                  </CommandItem>
                ),
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </Context.Provider>
  )
}

interface SearchTriggerProps {
  /** "row" sits in the sidebar list; "field" looks like a search input in the top bar. */
  variant: "row" | "field"
  className?: string
}

export function SearchTrigger({ variant, className }: SearchTriggerProps) {
  const { open, ready } = usePalette()
  const isRow = variant === "row"
  return (
    <button
      type="button"
      onClick={open}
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
      <kbd
        className={cn(
          "ml-auto h-5 items-center rounded-sm border border-(--hairline-strong) bg-bg/50 px-1 font-mono text-caption text-text-faint",
          isRow ? "hidden group-hover:inline-flex group-focus-visible:inline-flex" : "inline-flex",
        )}
      >
        ⌘K
      </kbd>
    </button>
  )
}
