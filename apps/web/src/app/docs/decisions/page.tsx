import { ArrowRight } from "lucide-react"
import type { Metadata } from "next"
import type { Route } from "next"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { ADR_INDEX } from "@/content/adr-index.generated"
import { IntentLink } from "@/components/layout/intent-link"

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
        description="Each record states the problem, the decision, the alternatives that lost and what the choice costs. Records are never rewritten: a changed mind gets a new record."
      />
      <ol aria-label="Decision records" className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {ADR_INDEX.map((adr) => (
          <li key={adr.slug}>
            <IntentLink
              href={`/docs/decisions/${adr.slug}` as Route}
              className="group flex h-full pressable flex-col gap-3 rounded-xl border bg-surface p-5 shadow-card hover:border-(--hairline-strong) hover:bg-raised"
            >
              <span className="flex items-center gap-2 font-mono text-footnote text-text-muted">
                ADR-{adr.number}
                <span aria-hidden>·</span>
                <span className="capitalize">{adr.status}</span>
              </span>
              <span className="text-headline text-text">{adr.title}</span>
              <span className="text-label text-pretty text-text-muted">{adr.summary}</span>
              <span className="mt-auto flex items-center gap-1 pt-1 text-label font-medium text-text-muted group-hover:text-text">
                Read the record
                <ArrowRight
                  aria-hidden
                  className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </span>
            </IntentLink>
          </li>
        ))}
      </ol>
    </PageContainer>
  )
}
