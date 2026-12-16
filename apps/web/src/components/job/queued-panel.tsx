import { Clock } from "lucide-react"
import { elapsedSeconds, formatDuration } from "@/lib/format"
import type { QueueNotice } from "@/lib/queue"

const TITLE_ID = "queued"

interface QueuedPanelProps {
  notice: QueueNotice
  since: string
  now: Date
}

/** Opens a queued job's page: it has not started yet, and this is why. */
export function QueuedPanel({ notice, since, now }: QueuedPanelProps) {
  return (
    <section aria-labelledby={TITLE_ID} className="border-b bg-surface gutter-x py-6">
      <div className="flex max-w-4xl flex-col gap-2">
        <header className="flex flex-wrap items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-raised text-text-muted">
            <Clock aria-hidden className="size-4" />
          </span>
          <h2 id={TITLE_ID} className="text-label font-semibold text-text">
            Queued · {notice.title}
          </h2>
          <span data-volatile className="font-mono text-caption text-text-muted tabular-nums">
            for {formatDuration(elapsedSeconds(since, null, now))}
          </span>
        </header>
        <p className="max-w-[72ch] text-label text-pretty text-text-muted">{notice.detail}</p>
      </div>
    </section>
  )
}
