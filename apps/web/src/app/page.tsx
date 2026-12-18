import { ArrowRight, PlayCircle } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { TourButton } from "@/components/tour/tour-button"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
import { LineNow, LineNowSkeleton } from "@/components/overview/line-now"
import { LiveDot } from "@/components/overview/live-dot"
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

const CTA = "h-11 w-full rounded-lg @lg:h-10 @lg:w-auto"

// The statement paints at once; the line and its numbers stream in beside and under it.
// One 12-column grid, 1200px wide: the statement takes 7 columns, the line 5, the strip all 12.
// Breakpoints follow the content width (container queries), not the window: the sidebar takes
// its share first.
interface OverviewPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function OverviewPage({ searchParams }: OverviewPageProps) {
  // Same switch as the board's "Show sample jobs": the line and its numbers follow it.
  const { samples } = await searchParams
  const includeSamples = samples === "1" ? true : samples === "0" ? false : undefined
  return (
    <PageContainer className="mx-auto max-w-[1264px]">
      <JsonLd data={siteJsonLd({ siteUrl: env.NEXT_PUBLIC_SITE_URL, sourceUrl: SOURCE_URL })} />
      <header className="@container relative isolate border-b gutter-x pt-10 lg:pt-16">
        <div aria-hidden className="hero-glow pointer-events-none absolute inset-0 -z-10" />
        <div className="grid grid-cols-1 gap-x-8 gap-y-12 @4xl:grid-cols-12">
          <div className="flex flex-col @4xl:col-span-7">
            <p className="flex h-6 items-center gap-2 font-mono text-footnote tracking-[0.08em] text-text-muted uppercase">
              <LiveDot />
              AI software factory
            </p>
            <h1 className="mt-4 max-w-[17ch] text-hero-sm text-balance text-text @2xl:text-hero">
              Issues in. Reviewed pull requests out. Humans on the judgment calls.
            </h1>
            <p className="mt-6 max-w-[56ch] text-lead text-pretty text-text-muted">
              Shipyard takes GitHub issues through intake, spec, build, a deterministic gate and
              specialist reviewers. Scripts verify, agents judge, and every step shows up live.
            </p>
            <div className="mt-8 flex flex-col gap-3 @lg:flex-row @lg:flex-wrap @lg:items-center">
              <Button asChild className={CTA}>
                <IntentLink href="/replay">
                  <PlayCircle aria-hidden />
                  Watch a replay
                </IntentLink>
              </Button>
              <Button asChild variant="outline" className={CTA}>
                <IntentLink href="/board">
                  Open the live board
                  <ArrowRight aria-hidden />
                </IntentLink>
              </Button>
              <TourButton className="h-11 @lg:h-10 @lg:px-3" />
            </div>
          </div>
          <Suspense fallback={<LineNowSkeleton />}>
            <LineNow includeSamples={includeSamples} />
          </Suspense>
        </div>
      </header>

      <Suspense fallback={<OverviewLiveSkeleton />}>
        <OverviewLive />
      </Suspense>
    </PageContainer>
  )
}
