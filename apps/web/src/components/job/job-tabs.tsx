"use client"

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { cn } from "@/lib/utils"

export interface JobTab {
  id: string
  label: string
  /** A short figure after the label, such as the artifacts in the tab or the total cost. */
  badge?: string
  panel: ReactNode
}

interface JobTabsProps {
  tabs: readonly JobTab[]
  /** The tab named in the URL, so a shared link opens on it. */
  initial: string
}

/**
 * The job's tabs, all rendered on the server and switched here without a request. The open tab
 * is written to the URL (?tab=), so a link to it can be shared; the first tab leaves the URL
 * clean. Arrow keys, Home and End move between tabs, as in the WAI-ARIA tabs pattern.
 */
export function JobTabs({ tabs, initial }: JobTabsProps) {
  const base = useId()
  const [active, setActive] = useState(() =>
    tabs.some((t) => t.id === initial) ? initial : (tabs[0]?.id ?? ""),
  )
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})

  const open = (id: string) => {
    setActive(id)
    const url = new URL(window.location.href)
    if (id === tabs[0]?.id) url.searchParams.delete("tab")
    else url.searchParams.set("tab", id)
    window.history.replaceState(window.history.state, "", url)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((t) => t.id === active)
    const target =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : event.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : -1
    const tab = tabs[target]
    if (!tab) return
    event.preventDefault()
    open(tab.id)
    refs.current[tab.id]?.focus()
  }

  return (
    <div className="flex flex-col">
      <div
        role="tablist"
        aria-label="Job sections"
        onKeyDown={onKeyDown}
        className="sticky top-(--topbar-height) z-10 flex gap-1 overflow-x-auto border-b bg-bg/95 gutter-x backdrop-blur-sm"
      >
        {tabs.map((tab) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[tab.id] = el
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              data-tab={tab.id}
              onClick={() => {
                open(tab.id)
              }}
              className={cn(
                "relative flex h-11 shrink-0 items-center gap-2 px-3 text-label font-medium whitespace-nowrap transition-colors",
                "outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset",
                selected ? "text-text" : "text-text-muted hover:text-text",
                // The active tab sits on a 2 px line, the only underline in the bar.
                "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full",
                selected ? "after:bg-text" : "after:bg-transparent",
              )}
            >
              {tab.label}
              {tab.badge ? (
                <span className="rounded-full bg-white/[0.06] px-1 font-mono text-caption text-text-muted tabular-nums">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${base}-panel-${tab.id}`}
          aria-labelledby={`${base}-tab-${tab.id}`}
          hidden={tab.id !== active}
          tabIndex={0}
          className="outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  )
}
