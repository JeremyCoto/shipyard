import type { Metadata } from "next"
import { SequenceWalkthrough } from "@/components/architecture/sequence-walkthrough"
import { SystemDiagram } from "@/components/architecture/system-diagram"
import { ArrowRight } from "lucide-react"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Panel } from "@/components/layout/panel"
import { Button } from "@/components/ui/button"
import { ADRS } from "@/lib/architecture"
import { IntentLink } from "@/components/layout/intent-link"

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
        actions={
          <Button asChild variant="ghost" size="sm">
            <IntentLink href="/docs/decisions">
              All records
              <ArrowRight aria-hidden />
            </IntentLink>
          </Button>
        }
      >
        <ol className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {ADRS.map((adr) => (
            <li key={adr.number}>
              <IntentLink
                href={adr.href}
                className="group flex h-full pressable items-center gap-3 rounded-lg border bg-raised px-4 py-3 text-label hover:border-(--hairline-strong) hover:bg-raised-hover"
              >
                <span className="shrink-0 font-mono text-footnote text-text-muted">
                  ADR-{adr.number}
                </span>
                <span className="text-text">{adr.title}</span>
                <ArrowRight
                  aria-hidden
                  className="ml-auto size-4 shrink-0 text-text-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-text motion-reduce:transition-none"
                />
              </IntentLink>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title="Credits" titleId="credits">
        <p className="max-w-3xl text-body text-pretty text-text-muted">
          The factory idea comes from Wyder&rsquo;s &ldquo;Software factory&rdquo; dashboard and
          from the ZazenCodes software factory for Claude Code (GPLv3). Shipyard is an independent
          implementation in TypeScript, under the MIT License: no code is copied from either.
        </p>
      </Panel>
    </PageContainer>
  )
}
