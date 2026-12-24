"use client"

import { useTimeZone } from "@/hooks/use-time-zone"
import { formatClockInZone, formatExact, formatInZone, formatUntil } from "@/lib/format"
import { Hint } from "./hint"

interface LocalMomentProps {
  at: string
  /**
   * "until": "in 23 h · Dec 24, 16:52 CST", for a time still to come. "clock": "16:52 CST", for
   * a moment on a timeline. Both name the visitor's zone, with the exact UTC time in a tooltip.
   */
  mode: "until" | "clock"
  /** Required for "until": the server's clock, so server and client print the same distance. */
  now?: Date
}

export function LocalMoment({ at, mode, now }: LocalMomentProps) {
  const zone = useTimeZone()
  const exact = formatExact(at)
  const text =
    mode === "clock"
      ? formatClockInZone(at, zone)
      : `${formatUntil(at, now ?? new Date())} · ${formatInZone(at, zone)}`
  return (
    <Hint label={exact}>
      <time
        dateTime={at}
        // The moment comes from the data and the visitor's zone, so visual tests mask it.
        data-volatile
        tabIndex={0}
        aria-label={`${text} (${exact})`}
        className="rounded-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        {text}
      </time>
    </Hint>
  )
}
