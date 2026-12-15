"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { createContext, useContext, type ReactNode } from "react"
import { useScrollEdges } from "@/hooks/use-scroll-edges"
import { cn } from "@/lib/utils"

export type SyncedScroll = ReturnType<typeof useScrollEdges<HTMLDivElement>>

/**
 * A sideways scroller whose arrows live outside it, in a header or toolbar, so they never
 * cover the content. The arrows only show while part of the content is out of view.
 */
export function createSyncedScroll(subject: string) {
  const Context = createContext<SyncedScroll | null>(null)

  function Provider({ children }: { children: ReactNode }) {
    const scroll = useScrollEdges<HTMLDivElement>()
    return <Context value={scroll}>{children}</Context>
  }

  /** The shared scroll state, or null outside a provider. */
  function useSynced(): SyncedScroll | null {
    return useContext(Context)
  }

  function Buttons() {
    const scroll = useContext(Context)
    if (!scroll) return null
    const { edges, scrollByPage } = scroll
    // Kept in the layout but hidden while everything fits, so measuring the scroller never
    // moves the toolbar (no layout shift) when the arrows turn out to be needed.
    const needed = edges.left || edges.right
    return (
      <div
        aria-hidden={needed ? undefined : true}
        className={cn("flex items-center gap-1", !needed && "invisible")}
      >
        <ScrollButton
          label={`Scroll ${subject} left`}
          disabled={!edges.left}
          onClick={() => {
            scrollByPage(-1)
          }}
        >
          <ChevronLeft aria-hidden className="size-4" />
        </ScrollButton>
        <ScrollButton
          label={`Scroll ${subject} right`}
          disabled={!edges.right}
          onClick={() => {
            scrollByPage(1)
          }}
        >
          <ChevronRight aria-hidden className="size-4" />
        </ScrollButton>
      </div>
    )
  }

  return { Provider, useSynced, Buttons }
}

interface ScrollButtonProps {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}

function ScrollButton({ label, disabled, onClick, children }: ScrollButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-8 touch-target pressable items-center justify-center rounded-lg border bg-surface text-text-muted",
        "hover:bg-raised hover:text-text disabled:pointer-events-none disabled:opacity-40",
      )}
    >
      {children}
    </button>
  )
}
