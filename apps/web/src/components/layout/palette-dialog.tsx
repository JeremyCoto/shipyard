"use client"

import { CommandDialog } from "@/components/ui/command"
import type { SearchEntry } from "@/lib/search"
import { PaletteSearch } from "./palette-search"

interface PaletteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (entry: SearchEntry) => void
}

/**
 * The ⌘K dialog and its search. It is a module of its own so the command list and the index
 * parser load when the palette is first wanted, not with every page.
 */
export function PaletteDialog({ open, onOpenChange, onPick }: PaletteDialogProps) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command palette"
      description="Find a job by number or title, or jump to a page, a board stage or the docs"
    >
      {open ? <PaletteSearch onPick={onPick} /> : null}
    </CommandDialog>
  )
}
