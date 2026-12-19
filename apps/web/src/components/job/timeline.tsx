import { cn } from "@/lib/utils"
import { TONE_CLASS } from "@/lib/stages"
import type { TimelineEntry } from "@/lib/view-models"

const time = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
})

interface TimelineProps {
  entries: readonly TimelineEntry[]
  /**
   * How many entries have happened, for a replay: the rest are drawn as what is still to come.
   * Every entry has happened when it is left out.
   */
  reached?: number
}

export function Timeline({ entries, reached = entries.length }: TimelineProps) {
  return (
    <ol className="relative flex flex-col gap-4 border-l border-border-strong pl-5">
      {entries.map((entry, i) => {
        const upcoming = i >= reached
        return (
          <li
            key={entry.id}
            aria-current={i === reached - 1 && reached < entries.length ? "step" : undefined}
            className="relative transition-opacity duration-200"
          >
            <span
              aria-hidden
              className={cn(
                "absolute top-1 -left-[calc(1.25rem+0.375rem+0.5px)] size-3 rounded-full border-2 bg-bg transition-colors duration-200",
                upcoming ? "border-(--hairline-strong) text-text-faint" : TONE_CLASS[entry.tone],
              )}
            />
            <div className="flex flex-wrap items-baseline gap-x-2">
              <p
                className={cn(
                  "text-label font-medium transition-colors duration-200",
                  upcoming ? "text-text-faint" : "text-text",
                )}
              >
                {upcoming ? <span className="sr-only">Still to come: </span> : null}
                {entry.title}
              </p>
              <time
                dateTime={entry.at}
                className="font-mono text-caption text-text-muted tabular-nums"
              >
                {time.format(new Date(entry.at))} UTC
              </time>
              <span className="font-mono text-caption text-text-muted">{entry.actor}</span>
            </div>
            {entry.detail && <p className="mt-1 text-footnote text-text-muted">{entry.detail}</p>}
          </li>
        )
      })}
    </ol>
  )
}
