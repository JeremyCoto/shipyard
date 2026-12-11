import { cn } from "@/lib/utils"
import { TONE_CLASS } from "@/lib/stages"
import type { TimelineEntry } from "@/lib/view-models"

const time = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
})

export function Timeline({ entries }: { entries: readonly TimelineEntry[] }) {
  return (
    <ol className="relative flex flex-col gap-4 border-l border-border-strong pl-5">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden
            className={cn(
              "absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 bg-bg",
              TONE_CLASS[entry.tone],
            )}
          />
          <div className="flex flex-wrap items-baseline gap-x-2">
            <p className="text-sm font-medium text-text">{entry.title}</p>
            <time dateTime={entry.at} className="font-mono text-2xs text-text-muted tabular-nums">
              {time.format(new Date(entry.at))} UTC
            </time>
            <span className="font-mono text-2xs text-text-muted">{entry.actor}</span>
          </div>
          {entry.detail && <p className="mt-0.5 text-xs text-text-muted">{entry.detail}</p>}
        </li>
      ))}
    </ol>
  )
}
