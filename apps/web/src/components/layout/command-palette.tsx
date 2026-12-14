"use client"

import { ArrowRight, ArrowUpRight, Columns3, Search } from "lucide-react"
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
import { NAV_ITEMS, RESOURCE_LINKS } from "@/lib/nav"
import { BOARD_COLUMNS } from "@/lib/stages"
import { isModShortcut } from "@/lib/keyboard"
import { cn } from "@/lib/utils"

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
        className="border bg-raised"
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
              {RESOURCE_LINKS.map((link) => (
                <CommandItem
                  key={link.href}
                  value={`${link.label} GitHub`}
                  onSelect={() => {
                    go(() => {
                      window.open(link.href, "_blank", "noopener,noreferrer")
                    })
                  }}
                >
                  <ArrowUpRight aria-hidden />
                  {link.label}
                </CommandItem>
              ))}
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
        "group flex items-center gap-2.5 text-text-muted transition-colors hover:text-text",
        isRow
          ? "w-full rounded-md px-2.5 py-[7px] text-[13px] hover:bg-white/5"
          : "h-8 w-56 rounded-md border bg-white/[0.03] px-2.5 text-xs hover:bg-white/[0.06]",
        className,
      )}
    >
      <Search aria-hidden className={isRow ? "size-4" : "size-3.5"} />
      <span>Search</span>
      <kbd
        className={cn(
          "ml-auto h-5 items-center rounded-[4px] border bg-bg/50 px-1.5 font-mono text-[10px] text-text-faint",
          isRow ? "hidden group-hover:inline-flex group-focus-visible:inline-flex" : "inline-flex",
        )}
      >
        ⌘K
      </kbd>
    </button>
  )
}
