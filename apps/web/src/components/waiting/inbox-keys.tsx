"use client"

import type { Route } from "next"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { canUsePageShortcut } from "@/lib/keyboard"

interface InboxKeysProps {
  /** The waiting jobs, in list order. */
  slugs: readonly string[]
  selected: string | null
  /** The inbox URL for a selected job, with the page's other parameters. */
  hrefs: Readonly<Record<string, string>>
}

/**
 * Inbox shortcuts: j and k move through the list, Enter (or o) opens the selected job. They
 * stay out of the way while a dialog is open or a field has the keyboard.
 */
export function InboxKeys({ slugs, selected, hrefs }: InboxKeysProps) {
  const router = useRouter()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !canUsePageShortcut(event)) return
      const index = selected ? slugs.indexOf(selected) : -1
      if (event.key === "j" || event.key === "k") {
        event.preventDefault()
        const next =
          slugs[Math.min(Math.max(index + (event.key === "j" ? 1 : -1), 0), slugs.length - 1)]
        if (!next || next === selected) return
        router.replace(hrefs[next] as Route, { scroll: false })
        document.querySelector<HTMLElement>(`[data-inbox-item="${next}"]`)?.focus()
      } else if ((event.key === "Enter" || event.key === "o") && selected) {
        // Enter on a focused link already follows it; this covers the page itself.
        if (event.target instanceof HTMLAnchorElement) return
        event.preventDefault()
        router.push(`/jobs/${selected}` as Route)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
    }
  }, [router, slugs, selected, hrefs])
  return null
}
