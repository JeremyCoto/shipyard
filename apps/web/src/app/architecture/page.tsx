import { ArrowRight } from "lucide-react"
import type { Metadata } from "next"
import { SequenceWalkthrough } from "@/components/architecture/sequence-walkthrough"
import { SystemDiagram } from "@/components/architecture/system-diagram"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { Button } from "@/components/ui/button"
import { ADRS } from "@/lib/architecture"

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
        description="Agents run in GitHub Actions, Postgres records every state change and refuses illegal ones, and the control plane in between decides."
      />
      <SystemDiagram />
      <Section
        title="One stage, end to end"
        titleId="sequence"
        description="What happens between “spec is done” and “the gate starts”."
        canvas
      >
        <SequenceWalkthrough />
      </Section>
      <Section
        title="Decisions"
        titleId="adrs"
        description="Each one written up with its context, the options considered and the consequences."
        flush
        bodyClassName="pt-2 pb-0 lg:pb-0"
        actions={
          <Button asChild variant="ghost" size="sm">
            <IntentLink href="/docs/decisions">
              All records
              <ArrowRight aria-hidden />
            </IntentLink>
          </Button>
        }
      >
        <ol className="grid border-t lg:grid-cols-2 lg:[&>li:nth-child(odd)]:border-r">
          {ADRS.map((adr) => (
            <li
              key={adr.number}
              className="border-b last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0"
            >
              <IntentLink
                href={adr.href}
                className="group flex min-h-11 items-center gap-3 gutter-x py-3 text-label transition-colors hover:bg-white/[0.03]"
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
      </Section>
      <Section title="Credits" titleId="credits">
        <dl className="hairline-grid grid-cols-1 md:grid-cols-2">
          <div className="flex flex-col gap-1 py-1">
            <dt className="text-label font-medium text-text">Inspired by</dt>
            <dd className="max-w-[64ch] text-label text-pretty text-text-muted">
              Wyder&rsquo;s &ldquo;Software factory&rdquo; dashboard, and the ZazenCodes software
              factory for Claude Code (GPLv3).
            </dd>
          </div>
          <div className="flex flex-col gap-1 py-1">
            <dt className="text-label font-medium text-text">Built as</dt>
            <dd className="max-w-[64ch] text-label text-pretty text-text-muted">
              An independent implementation in TypeScript, under the MIT License: no code is copied
              from either.
            </dd>
          </div>
        </dl>
      </Section>
    </PageContainer>
  )
}
