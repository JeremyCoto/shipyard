import type { Metadata } from "next"
import { SequenceWalkthrough } from "@/components/architecture/sequence-walkthrough"
import { SystemDiagram } from "@/components/architecture/system-diagram"
import { PageHeader } from "@/components/layout/page-header"
import { ADRS } from "@/lib/architecture"
import { repoFileUrl } from "@/lib/nav"

export const metadata: Metadata = {
  title: "Architecture",
  description:
    "How Shipyard splits control, execution and data planes, and the decisions behind it.",
}

export default function ArchitecturePage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Architecture"
        title="Three planes, one source of truth"
        description="Vercel cannot run long builds, so agents run in GitHub Actions. Postgres holds every state change and refuses illegal ones. The control plane in between only decides and records."
      />
      <section aria-labelledby="system" className="flex flex-col gap-4">
        <h2 id="system" className="text-lg font-semibold text-text">
          The system
        </h2>
        <p className="text-sm text-text-muted">
          Hover, focus or tap any box to see what it is responsible for.
        </p>
        <SystemDiagram />
      </section>
      <section aria-labelledby="sequence" className="flex flex-col gap-4">
        <h2 id="sequence" className="text-lg font-semibold text-text">
          One stage, end to end
        </h2>
        <p className="text-sm text-text-muted">
          What happens between “spec is done” and “the gate starts”.
        </p>
        <SequenceWalkthrough />
      </section>
      <section aria-labelledby="adrs" className="flex flex-col gap-4">
        <h2 id="adrs" className="text-lg font-semibold text-text">
          Decisions
        </h2>
        <p className="text-sm text-text-muted">
          Each decision is written up with its context, the options considered and the consequences.
        </p>
        <ol className="grid gap-2 md:grid-cols-2">
          {ADRS.map((adr) => (
            <li key={adr.number}>
              <a
                href={repoFileUrl(`docs/adr/${adr.file}`)}
                target="_blank"
                rel="noreferrer"
                className="flex items-baseline gap-3 rounded-xl border bg-raised px-4 py-3 text-sm transition-colors hover:bg-raised-hover"
              >
                <span className="font-mono text-2xs text-text-muted">ADR-{adr.number}</span>
                <span className="text-text">{adr.title}</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
