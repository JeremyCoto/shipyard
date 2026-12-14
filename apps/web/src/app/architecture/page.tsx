import type { Metadata } from "next"
import { SequenceWalkthrough } from "@/components/architecture/sequence-walkthrough"
import { SystemDiagram } from "@/components/architecture/system-diagram"
import { ArrowUpRight } from "lucide-react"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Panel } from "@/components/layout/panel"
import { ADRS } from "@/lib/architecture"
import { repoFileUrl } from "@/lib/nav"

export const metadata: Metadata = {
  title: "Architecture",
  description:
    "How Shipyard splits control, execution and data planes, and the decisions behind it.",
}

export default function ArchitecturePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Three planes, one source of truth"
        description="Vercel cannot run long builds, so agents run in GitHub Actions. Postgres holds every state change and refuses illegal ones. The control plane in between only decides and records."
      />
      <Panel
        title="The system"
        titleId="system"
        description="Hover, focus or tap any box to see what it is responsible for."
      >
        <SystemDiagram />
      </Panel>
      <Panel
        title="One stage, end to end"
        titleId="sequence"
        description="What happens between “spec is done” and “the gate starts”."
      >
        <SequenceWalkthrough />
      </Panel>
      <Panel
        title="Decisions"
        titleId="adrs"
        description="Each decision is written up with its context, the options considered and the consequences."
      >
        <ol className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {ADRS.map((adr) => (
            <li key={adr.number}>
              <a
                href={repoFileUrl(`docs/adr/${adr.file}`)}
                target="_blank"
                rel="noreferrer"
                className="group flex h-full items-baseline gap-3 rounded-lg border bg-raised px-4 py-3 text-sm transition-colors hover:bg-raised-hover"
              >
                <span className="font-mono text-2xs text-text-muted">ADR-{adr.number}</span>
                <span className="text-text">{adr.title}</span>
                <ArrowUpRight
                  aria-hidden
                  className="ml-auto size-3.5 shrink-0 self-center text-text-faint transition-colors group-hover:text-text"
                />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ol>
      </Panel>
    </PageContainer>
  )
}
