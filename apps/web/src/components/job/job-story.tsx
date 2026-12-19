import { ChevronRight, FileText } from "lucide-react"
import { ARTIFACT_LABEL } from "@/components/artifact/artifact-viewer"
import type { StoryRound } from "@/lib/job-detail"
import { TONE_CLASS } from "@/lib/stages"
import { cn } from "@/lib/utils"
import type { TimelineEntry } from "@/lib/view-models"
import { RelativeTime } from "./relative-time"

interface JobStoryProps {
  rounds: readonly StoryRound[]
  now: Date
}

/**
 * The whole job in order, round by round: each stage change, and each artifact where it was
 * written as one line that opens to its summary. The full artifacts live in their own tabs.
 */
export function JobStory({ rounds, now }: JobStoryProps) {
  if (rounds.length === 0) {
    return <p className="text-label text-text-muted">Nothing has happened yet.</p>
  }
  return (
    <div className="flex flex-col gap-6">
      {rounds.map(({ round, items }) => (
        <section key={round} aria-labelledby={`round-${String(round)}`} className="flex flex-col">
          <h3
            id={`round-${String(round)}`}
            className="mb-3 font-mono text-footnote font-medium text-text-muted"
          >
            Round {round}
          </h3>
          <ol className="ml-2 flex flex-col gap-3 border-l border-border-strong pl-6">
            {items.map((item) => (
              <li
                key={item.kind === "artifact" ? item.artifact.id : `event-${item.entry.id}`}
                className="relative"
              >
                {item.kind === "event" ? (
                  <StoryEvent entry={item.entry} now={now} />
                ) : (
                  <>
                    <span
                      aria-hidden
                      className="absolute top-1 -left-[calc(1.5rem+0.625rem+0.5px)] flex size-5 items-center justify-center rounded-full border bg-bg text-text-muted pointer-coarse:top-3"
                    >
                      <FileText className="size-3" />
                    </span>
                    <details className="group/artifact">
                      <summary className="flex min-h-7 cursor-pointer list-none flex-wrap items-center gap-2 rounded-md hover-surface text-label outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                        <ChevronRight
                          aria-hidden
                          className="size-3.5 text-text-faint transition-transform group-open/artifact:rotate-90"
                        />
                        <span className="font-medium text-text">
                          {ARTIFACT_LABEL[item.artifact.kind]}
                        </span>
                        {item.artifact.headline ? (
                          <span className="rounded-sm border bg-raised px-1 font-mono text-caption text-text">
                            {item.artifact.headline}
                          </span>
                        ) : null}
                        <RelativeTime at={item.artifact.at} now={now} />
                      </summary>
                      <ul className="mt-2 mb-1 flex list-disc flex-col gap-1 pl-10 text-footnote text-text-muted marker:text-text-faint">
                        {item.artifact.summary.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </details>
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}

function StoryEvent({ entry, now }: { entry: TimelineEntry; now: Date }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute top-2 -left-[calc(1.5rem+0.375rem+0.5px)] size-3 rounded-full border-2 bg-bg",
          TONE_CLASS[entry.tone],
        )}
      />
      <div className="flex min-h-7 flex-wrap items-center gap-x-2">
        <p className="text-label font-medium text-text">{entry.title}</p>
        <RelativeTime at={entry.at} now={now} />
        <span className="font-mono text-caption text-text-muted">{entry.actor}</span>
      </div>
      {entry.detail && <p className="text-footnote text-text-muted">{entry.detail}</p>}
    </>
  )
}
