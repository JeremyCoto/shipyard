import { FileText } from "lucide-react"
import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import type { StoryRound } from "@/lib/job-detail"
import { TONE_CLASS } from "@/lib/stages"
import { cn } from "@/lib/utils"
import type { TimelineEntry } from "@/lib/view-models"

const time = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
})

/** The whole job in order: each stage change, and each artifact right where it was written. */
export function JobStory({ rounds }: { rounds: readonly StoryRound[] }) {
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
          <ol className="ml-2 flex flex-col gap-4 border-l border-border-strong pl-6">
            {items.map((item) => (
              <li
                key={item.kind === "artifact" ? item.artifact.id : `event-${item.entry.id}`}
                className="relative"
              >
                {item.kind === "event" ? (
                  <StoryEvent entry={item.entry} />
                ) : (
                  <>
                    <span
                      aria-hidden
                      className="absolute top-3 -left-[calc(1.5rem+0.625rem+0.5px)] flex size-5 items-center justify-center rounded-full border bg-bg text-text-muted"
                    >
                      <FileText className="size-3" />
                    </span>
                    <ArtifactViewer
                      level={4}
                      kind={item.artifact.kind}
                      round={item.artifact.round}
                      summary={item.artifact.summary}
                      content={item.artifact.content}
                      {...(item.artifact.headline ? { headline: item.artifact.headline } : {})}
                    />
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

function StoryEvent({ entry }: { entry: TimelineEntry }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute top-1 -left-[calc(1.5rem+0.375rem+0.5px)] size-3 rounded-full border-2 bg-bg",
          TONE_CLASS[entry.tone],
        )}
      />
      <div className="flex flex-wrap items-baseline gap-x-2">
        <p className="text-label font-medium text-text">{entry.title}</p>
        <time dateTime={entry.at} className="font-mono text-caption text-text-muted tabular-nums">
          {time.format(new Date(entry.at))} UTC
        </time>
        <span className="font-mono text-caption text-text-muted">{entry.actor}</span>
      </div>
      {entry.detail && <p className="mt-1 text-footnote text-text-muted">{entry.detail}</p>}
    </>
  )
}
