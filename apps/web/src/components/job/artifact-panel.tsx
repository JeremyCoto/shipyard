import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import type { ArtifactView } from "@/lib/job-detail"

interface ArtifactPanelProps {
  artifacts: readonly ArtifactView[]
  /** What the panel holds when there is nothing yet, in one sentence. */
  empty: string
}

/** One tab's artifacts, round by round and open in full: here, reading them is the point. */
export function ArtifactPanel({ artifacts, empty }: ArtifactPanelProps) {
  if (artifacts.length === 0) {
    return <p className="text-label text-text-muted">{empty}</p>
  }
  const rounds = [...new Set(artifacts.map((a) => a.round))].toSorted((a, b) => a - b)
  return (
    // Artifacts of one round sit side by side when there is room, and one alone takes the width.
    <div className="flex flex-col gap-8">
      {rounds.map((round) => (
        <section key={round} aria-label={`Round ${String(round)}`} className="flex flex-col gap-3">
          {rounds.length > 1 ? (
            <h3 className="font-mono text-footnote font-medium text-text-muted">Round {round}</h3>
          ) : null}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(34rem,100%),1fr))] items-start gap-3">
            {artifacts
              .filter((a) => a.round === round)
              .map((artifact) => (
                <ArtifactViewer
                  key={artifact.id}
                  level={rounds.length > 1 ? 4 : 3}
                  kind={artifact.kind}
                  round={artifact.round}
                  summary={artifact.summary}
                  content={artifact.content}
                  expanded
                  {...(artifact.headline ? { headline: artifact.headline } : {})}
                />
              ))}
          </div>
        </section>
      ))}
    </div>
  )
}
