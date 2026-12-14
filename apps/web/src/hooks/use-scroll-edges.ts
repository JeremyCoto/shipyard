"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export interface ScrollEdges {
  /** Content hidden off the left edge. */
  left: boolean
  /** Content hidden off the right edge. */
  right: boolean
}

// Sub-pixel scroll positions never quite reach the end.
const EDGE_TOLERANCE_PX = 2

export function scrollEdges(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
): ScrollEdges {
  return {
    left: scrollLeft > EDGE_TOLERANCE_PX,
    right: scrollLeft + clientWidth < scrollWidth - EDGE_TOLERANCE_PX,
  }
}

/** Tracks which sides of a horizontal scroller have hidden content, and scrolls by a page. */
export function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [edges, setEdges] = useState<ScrollEdges>({ left: false, right: false })

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const next = scrollEdges(el.scrollLeft, el.clientWidth, el.scrollWidth)
    setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next))
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Fires once on observe, then on every resize of the scroller or its content.
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    for (const child of el.children) observer.observe(child)
    el.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener("scroll", measure)
    }
  }, [measure])

  const scrollByPage = useCallback((direction: -1 | 1) => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" })
  }, [])

  return { ref, edges, scrollByPage }
}

const FADE_PX = 40

/** A mask that fades whichever side of the scroller still has content to reveal. */
export function edgeMask({ left, right }: ScrollEdges, fadePx: number = FADE_PX): string {
  const start = left ? `transparent, black ${String(fadePx)}px` : "black, black"
  const end = right ? `black calc(100% - ${String(fadePx)}px), transparent` : "black, black"
  return `linear-gradient(to right, ${start}, ${end})`
}
