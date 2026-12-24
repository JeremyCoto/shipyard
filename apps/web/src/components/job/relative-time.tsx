"use client"

import { Hint } from "@/components/ui/hint"
import { useTimeZone } from "@/hooks/use-time-zone"
import { formatAgo, formatExact, formatInZone } from "@/lib/format"

/**
 * A time as "5m ago", with the moment in the visitor's own zone and in UTC in a tooltip and in
 * the accessible name. It takes focus, so the tooltip opens from the keyboard too.
 */
export function RelativeTime({ at, now }: { at: string; now: Date }) {
  const zone = useTimeZone()
  const exact = zone === "UTC" ? formatExact(at) : `${formatInZone(at, zone)} · ${formatExact(at)}`
  return (
    <Hint label={exact}>
      <time
        dateTime={at}
        tabIndex={0}
        aria-label={exact}
        data-volatile
        className="rounded-sm font-mono text-caption text-text-muted tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        {formatAgo(at, now)}
      </time>
    </Hint>
  )
}
