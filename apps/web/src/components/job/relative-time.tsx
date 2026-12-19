import { Hint } from "@/components/ui/hint"
import { formatAgo, formatExact } from "@/lib/format"

/**
 * A time as "5m ago", with the exact moment in a tooltip and in the accessible name. It takes
 * focus, so the tooltip opens from the keyboard too.
 */
export function RelativeTime({ at, now }: { at: string; now: Date }) {
  const exact = formatExact(at)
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
