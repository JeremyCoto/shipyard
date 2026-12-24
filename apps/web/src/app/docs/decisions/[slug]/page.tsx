import { ArrowLeft, ArrowRight } from "lucide-react"
import type { Metadata, Route } from "next"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { DocMarkdown } from "@/components/docs/doc-markdown"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { Button } from "@/components/ui/button"
import { ADR_INDEX } from "@/content/adr-index.generated"
import { ADR_BODY } from "@/content/docs.generated"
import { cn } from "@/lib/utils"
import { IntentLink } from "@/components/layout/intent-link"

// Every record is known at build time; anything else is a 404.
export const dynamicParams = false

export function generateStaticParams(): { slug: string }[] {
  return ADR_INDEX.map((adr) => ({ slug: adr.slug }))
}

interface DecisionPageProps {
  params: Promise<{ slug: string }>
}

function find(slug: string) {
  const index = ADR_INDEX.findIndex((adr) => adr.slug === slug)
  const adr = ADR_INDEX[index]
  const body = adr ? ADR_BODY[adr.slug] : undefined
  if (!adr || body === undefined) notFound()
  return { adr, body, prev: ADR_INDEX[index - 1], next: ADR_INDEX[index + 1] }
}

export async function generateMetadata({ params }: DecisionPageProps): Promise<Metadata> {
  const { adr } = find((await params).slug)
  return { title: `ADR-${adr.number}: ${adr.title}`, description: adr.summary }
}

export default async function DecisionPage({ params }: DecisionPageProps) {
  const { adr, body, prev, next } = find((await params).slug)
  return (
    <PageContainer>
      <PageHeader
        eyebrow={
          <p className="font-mono text-footnote text-text-muted">
            ADR-{adr.number} · <span className="capitalize">{adr.status}</span> · {adr.date}
          </p>
        }
        title={adr.title}
        description={adr.summary}
        actions={
          <Button asChild variant="outline" size="sm">
            <IntentLink href="/docs/decisions">
              <ArrowLeft aria-hidden />
              All records
            </IntentLink>
          </Button>
        }
      />
      <Section>
        <article aria-label={`ADR-${adr.number}`} className="max-w-[45rem] xl:max-w-none">
          <DocMarkdown source={body} base="docs/adr" />
        </article>
      </Section>
      <nav aria-label="More records" className="grid border-t sm:grid-cols-2">
        {prev ? (
          <RecordLink href={`/docs/decisions/${prev.slug}` as Route} direction="prev">
            ADR-{prev.number}: {prev.title}
          </RecordLink>
        ) : null}
        {next ? (
          <RecordLink href={`/docs/decisions/${next.slug}` as Route} direction="next">
            ADR-{next.number}: {next.title}
          </RecordLink>
        ) : null}
      </nav>
    </PageContainer>
  )
}

function RecordLink({
  href,
  direction,
  children,
}: {
  href: Route
  direction: "prev" | "next"
  children: ReactNode
}) {
  const isNext = direction === "next"
  return (
    <IntentLink
      href={href}
      className={cn(
        "group flex flex-col gap-1 gutter-x py-4 transition-colors hover:bg-white/[0.03]",
        isNext && "items-end text-right sm:col-start-2 sm:border-l",
        !isNext && "border-b sm:border-b-0",
      )}
    >
      <span className="flex items-center gap-1 text-footnote text-text-muted">
        {isNext ? null : <ArrowLeft aria-hidden className="size-4" />}
        {isNext ? "Next" : "Previous"}
        {isNext ? <ArrowRight aria-hidden className="size-4" /> : null}
      </span>
      <span className="text-label font-medium text-text">{children}</span>
    </IntentLink>
  )
}
