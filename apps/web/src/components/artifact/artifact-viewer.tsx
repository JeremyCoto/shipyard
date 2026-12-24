import type { ArtifactKind } from "@shipyard/core"
import { ChevronRight } from "lucide-react"
import { ARTIFACT_LABEL } from "./artifact-labels"
import { ArtifactMarkdown } from "./markdown"

interface ArtifactViewerProps {
  kind: ArtifactKind
  round: number
  summary: readonly string[]
  content: string
  /** Parsed header fields worth showing at a glance, such as DECISION or VERDICT. */
  headline?: string
  /** Heading level of the artifact title, to fit the outline of the page around it. */
  level?: 3 | 4
  /** Opens the full artifact from the start, where reading it is the point of the view. */
  expanded?: boolean
}

/** Summary first; the full artifact stays one click away. */
export function ArtifactViewer({
  kind,
  round,
  summary,
  content,
  headline,
  level = 3,
  expanded = false,
}: ArtifactViewerProps) {
  const Heading = level === 3 ? "h3" : "h4"
  return (
    <article className="rounded-xl border bg-surface">
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <Heading className="text-label font-semibold text-text">{ARTIFACT_LABEL[kind]}</Heading>
        <span className="font-mono text-caption text-text-muted">round {round}</span>
        {headline && (
          <span className="ml-auto rounded-md border bg-raised px-2 py-1 font-mono text-caption text-text">
            {headline}
          </span>
        )}
      </header>
      <ul className="flex list-disc flex-col gap-1 py-3 pr-4 pl-8 text-label text-text marker:text-text-muted">
        {summary.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <details open={expanded} className="group border-t">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-footnote font-medium text-text-muted hover:text-text [&::-webkit-details-marker]:hidden">
          <ChevronRight
            aria-hidden
            className="size-3.5 transition-transform group-open:rotate-90"
          />
          Full artifact
        </summary>
        {/* Long text keeps a reading measure inside the full-width artifact. */}
        <div className="border-t px-4 py-3 [&>*]:max-w-[80ch]">
          <ArtifactMarkdown source={content} below={level} />
        </div>
      </details>
    </article>
  )
}
