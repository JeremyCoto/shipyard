"use client"

import { useEffect, useState } from "react"

/**
 * The id of the section being read: the last of `ids` whose heading has scrolled past the
 * top band of the viewport. Null until the page has mounted.
 */
export function useActiveAnchor(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null)
  const key = ids.join("|")

  useEffect(() => {
    const anchors = key ? key.split("|") : []
    const headings = anchors.flatMap((id) => {
      const el = document.getElementById(id)
      return el ? [el] : []
    })
    if (headings.length === 0) return
    const update = () => {
      // Below the sticky top bar, with a little room to read the heading.
      const line = window.innerHeight * 0.25
      let current = headings[0]?.id ?? null
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= line) current = heading.id
      }
      setActive(current)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [key])

  return active
}
