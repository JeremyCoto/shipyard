"use client"

import { useLayoutEffect, useRef, useState } from "react"
import { Hint } from "@/components/ui/hint"
import { CHECK_LABEL } from "@/lib/stages"
import type { RoundChip } from "@/lib/view-models"
import { VerdictChip } from "./verdict-chip"

const VERDICT_WORD: Record<RoundChip["verdict"], string> = {
  pass: "passed",
  fail: "failed",
  changes: "changes requested",
  running: "running",
  pending: "not started",
}
// Room kept for the "+N" pill and its gap.
const MORE_PX = 36
const GAP_PX = 4

/**
 * A round's checks on one line. The chips that do not fit fold into "+N", and its tooltip names
 * them, so a card keeps its height whatever the column width.
 */
export function ChipRow({ chips }: { chips: readonly RoundChip[] }) {
  const ref = useRef<HTMLUListElement>(null)
  const widths = useRef<number[] | null>(null)
  const [shown, setShown] = useState(chips.length)

  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    // Chip widths are read once, while every chip is still on the line.
    widths.current ??= [...list.querySelectorAll<HTMLElement>("[data-chip]")].map(
      (chip) => chip.getBoundingClientRect().width,
    )
    const fit = () => {
      const all = widths.current ?? []
      const room = list.clientWidth
      const total = all.reduce((sum, w, i) => sum + w + (i > 0 ? GAP_PX : 0), 0)
      if (total <= room) {
        setShown(all.length)
        return
      }
      let used = MORE_PX
      let count = 0
      for (const w of all) {
        if (used + w + GAP_PX > room) break
        used += w + GAP_PX
        count += 1
      }
      setShown(count)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(list)
    return () => {
      observer.disconnect()
    }
  }, [])

  const hidden = chips.slice(shown)
  return (
    <ul
      aria-label="Checks this round"
      ref={ref}
      className="flex h-6 flex-nowrap gap-1 overflow-hidden"
    >
      {chips.map((chip, i) => (
        <li key={chip.check} data-chip className={i < shown ? "shrink-0" : "hidden"}>
          <VerdictChip chip={chip} />
        </li>
      ))}
      {hidden.length > 0 ? (
        <li className="relative z-10 shrink-0">
          <Hint
            label={hidden
              .map((chip) => `${CHECK_LABEL[chip.check]}: ${VERDICT_WORD[chip.verdict]}`)
              .join(" · ")}
          >
            <span
              tabIndex={0}
              className="inline-flex h-6 items-center rounded-md border px-2 font-mono text-footnote text-text-muted"
            >
              +{hidden.length}
              <span className="sr-only"> more checks</span>
            </span>
          </Hint>
        </li>
      ) : null}
    </ul>
  )
}
