import { ArrowRight, PlayCircle } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { TourButton } from "@/components/tour/tour-button"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { LineSummary, LineSummarySkeleton } from "@/components/overview/line-summary"
import { OverviewLive, OverviewLiveSkeleton } from "@/components/overview/overview-live"
import { JsonLd } from "@/components/seo/json-ld"
import { Button } from "@/components/ui/button"
import { SOURCE_URL } from "@/lib/nav"
import { SITE_DESCRIPTION, siteJsonLd } from "@/lib/structured-data"
import { env } from "@/server/env"

export const metadata: Metadata = {
  title: { absolute: "Shipyard — AI Software Factory" },
  description: SITE_DESCRIPTION,
}

// The statement paints at once; the live bands below it wait for data.
export default function OverviewPage() {
  return (
    <PageContainer>
      <JsonLd data={siteJsonLd({ siteUrl: env.NEXT_PUBLIC_SITE_URL, sourceUrl: SOURCE_URL })} />
      {/* Same columns as the bands below, so the summary lines up with "Waiting on a person".
          No panels: the statement and the numbers sit on the page, lit by one faint glow. */}
      <header className="relative isolate grid border-b lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div aria-hidden className="hero-glow pointer-events-none absolute inset-0 -z-10" />
        <div className="flex flex-col gap-4 gutter-x pt-8 pb-6 lg:pt-10 lg:pb-10">
          <p className="flex h-6 items-center gap-2 font-mono text-caption tracking-wide text-text-muted uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-success" />
            AI software factory
          </p>
          <h1 className="max-w-3xl text-heading text-balance text-text sm:text-title">
            Issues in. Reviewed pull requests out. Humans on the judgment calls.
          </h1>
          <p className="max-w-[72ch] text-body text-pretty text-text-muted">
            Shipyard takes GitHub issues through intake, spec, build, a deterministic gate and
            specialist reviewers. Scripts verify, agents judge, and every step shows up live.
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button asChild>
              <IntentLink href="/replay">
                <PlayCircle aria-hidden />
                Watch a replay
              </IntentLink>
            </Button>
            <Button asChild variant="outline">
              <IntentLink href="/board">
                Open the live board
                <ArrowRight aria-hidden />
              </IntentLink>
            </Button>
            <TourButton />
          </div>
        </div>
        <div className="gutter-x pb-8 lg:pt-10 lg:pb-10">
          <Suspense fallback={<LineSummarySkeleton />}>
            <LineSummary />
          </Suspense>
        </div>
      </header>

      <Suspense fallback={<OverviewLiveSkeleton />}>
        <OverviewLive />
      </Suspense>
    </PageContainer>
  )
}
