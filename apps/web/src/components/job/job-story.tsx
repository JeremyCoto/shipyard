"use client"

import { ChevronRight, FileText } from "lucide-react"
import { useId, useState, type ReactNode } from "react"
import { ARTIFACT_LABEL } from "@/components/artifact/artifact-labels"
import type { ArtifactView, StoryRound } from "@/lib/job-detail"
import { TONE_CLASS } from "@/lib/stages"
import { cn } from "@/lib/utils"
import type { TimelineEntry } from "@/lib/view-models"
import { RelativeTime } from "./relative-time"

interface JobStoryProps {
  rounds: readonly StoryRound[]
  now: Date
  /** Each artifact in full, rendered on the server, keyed by artifact id. */
  details: Readonly<Record<string, ReactNode>>
}

const latestArtifact = (rounds: readonly StoryRound[]): string | null => {
  for (const { items } of [...rounds].reverse()) {
    for (const item of [...items].reverse()) if (item.kind === "artifact") return item.artifact.id
  }
  return null
}

/**
 * The whole job in order, round by round: each stage change, and each artifact where it was
 * written. Picking an artifact opens it beside the timeline on a wide screen, and under its line
 * on a narrow one; the latest one is open to start with.
 */
export function JobStory({ rounds, now, details }: JobStoryProps) {
  const paneId = useId()
  const [selected, setSelected] = useState<string | null>(() => latestArtifact(rounds))
  if (rounds.length === 0) {
    return <p className="text-label text-text-muted">Nothing has happened yet.</p>
  }
  const pane = selected ? details[selected] : null
  return (
    <div className="@container">
      <div className="grid gap-8 @5xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] @7xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {rounds.map(({ round, items }) => (
            <section
              key={round}
              aria-labelledby={`round-${String(round)}`}
              className="flex flex-col"
            >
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
                      <StoryArtifact
                        artifact={item.artifact}
                        now={now}
                        open={selected === item.artifact.id}
                        paneId={paneId}
                        onToggle={() => {
                          setSelected((id) => (id === item.artifact.id ? null : item.artifact.id))
                        }}
                      />
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
        <div id={paneId} aria-live="polite" className="hidden @5xl:block @5xl:border-l @5xl:pl-8">
          <div className="sticky top-[calc(var(--topbar-height)+1.5rem)]">
            {pane ?? (
              <p className="text-label text-text-muted">
                Pick an artifact on the timeline to read it here.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

interface StoryArtifactProps {
  artifact: ArtifactView
  now: Date
  open: boolean
  paneId: string
  onToggle: () => void
}

function StoryArtifact({ artifact, now, open, paneId, onToggle }: StoryArtifactProps) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute top-1 -left-[calc(1.5rem+0.625rem+0.5px)] flex size-5 items-center justify-center rounded-full border bg-bg pointer-coarse:top-3",
          open ? "border-(--hairline-strong) text-text" : "text-text-muted",
        )}
      >
        <FileText className="size-3" />
      </span>
      <div className="flex min-h-7 flex-wrap items-center gap-2 pointer-coarse:min-h-11">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={paneId}
          onClick={onToggle}
          className={cn(
            "-ml-1 flex min-h-7 items-center gap-2 rounded-md hover-surface px-1 text-label outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:min-h-11",
            open && "bg-(--hover-tint)",
          )}
        >
          <ChevronRight
            aria-hidden
            className={cn("size-3.5 text-text-faint transition-transform", open && "rotate-90")}
          />
          <span className="font-medium text-text">{ARTIFACT_LABEL[artifact.kind]}</span>
          {artifact.headline ? (
            <span className="rounded-sm border bg-raised px-1 font-mono text-caption text-text">
              {artifact.headline}
            </span>
          ) : null}
        </button>
        <RelativeTime at={artifact.at} now={now} />
      </div>
      {/* Narrow screens read the summary in place; wide ones read the whole artifact beside it. */}
      {open ? (
        <ul className="mt-2 mb-1 flex list-disc flex-col gap-1 pl-10 text-footnote text-text-muted marker:text-text-faint @5xl:hidden">
          {artifact.summary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
    </>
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
