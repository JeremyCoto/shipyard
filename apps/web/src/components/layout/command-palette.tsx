"use client"

import { ArrowRight, FolderGit2, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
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
import { NAV_ITEMS, REPO_URL } from "@/lib/nav"

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const router = useRouter()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    // Lets tests wait until the shortcut listener is attached.
    if (trigger.current) trigger.current.dataset.ready = "true"
    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [])

  const go = useCallback((action: () => void) => {
    setOpen(false)
    action()
  }, [])

  return (
    <>
      <button
        type="button"
        ref={trigger}
        onClick={() => {
          setOpen(true)
        }}
        className="flex h-8 items-center gap-2 rounded-lg border border-border-strong bg-surface/60 px-2.5 text-xs text-text-muted transition-colors hover:text-text"
      >
        <Search aria-hidden className="size-3.5" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded border border-border-strong px-1 font-mono text-2xs sm:inline">
          ⌘K
        </kbd>
        <span className="sr-only sm:hidden">Open command palette</span>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Command palette"
        description="Jump to a page or open the source"
        className="border glass"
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
            <CommandGroup heading="Links">
              <CommandItem
                value="GitHub source code repository"
                onSelect={() => {
                  go(() => {
                    window.open(REPO_URL, "_blank", "noopener,noreferrer")
                  })
                }}
              >
                <FolderGit2 aria-hidden />
                Source on GitHub
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}
