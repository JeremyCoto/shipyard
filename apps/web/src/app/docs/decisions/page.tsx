import { ArrowRight } from "lucide-react"
import type { Metadata, Route } from "next"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { ADR_INDEX } from "@/content/adr-index.generated"

export const metadata: Metadata = {
  title: "Decision records",
  description:
    "Every architecture decision behind Shipyard, with its context, options and consequences.",
}

export default function DecisionsPage() {
  return (
    <PageContainer>
      <PageHeader
        title="Decision records"
        description="The problem, the decision, the alternatives that lost and what the choice costs. Never rewritten."
      />
      <Section flush bodyClassName="py-0 lg:py-0">
        <ol aria-label="Decision records" className="divide-y">
          {ADR_INDEX.map((adr) => (
            <li key={adr.slug}>
              <IntentLink
                href={`/docs/decisions/${adr.slug}` as Route}
                className="group flex items-start gap-4 gutter-x py-4 transition-colors hover:bg-white/[0.03]"
              >
                <span className="w-16 shrink-0 pt-1 font-mono text-footnote text-text-muted">
                  ADR-{adr.number}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-body font-medium text-text">{adr.title}</span>
                  <span className="max-w-[80ch] text-label text-pretty text-text-muted">
                    {adr.summary}
                  </span>
                </span>
                <span className="hidden shrink-0 pt-1 font-mono text-footnote text-text-muted capitalize sm:block">
                  {adr.status}
                </span>
                <ArrowRight
                  aria-hidden
                  className="mt-1 size-4 shrink-0 text-text-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-text motion-reduce:transition-none"
                />
              </IntentLink>
            </li>
          ))}
        </ol>
      </Section>
    </PageContainer>
  )
}
