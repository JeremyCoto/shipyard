import { ArrowRight, PlayCircle } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { IntentLink } from "@/components/layout/intent-link"
import { PageContainer } from "@/components/layout/page-container"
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
      <header className="flex flex-col gap-5 border-b gutter-x py-6 lg:flex-row lg:items-end lg:justify-between lg:py-8">
        <div className="flex max-w-4xl flex-col gap-3">
          <p className="inline-flex h-6 w-fit items-center gap-2 rounded-full border border-(--hairline-strong) px-3 font-mono text-caption text-text-muted">
            <span aria-hidden className="size-1.5 rounded-full bg-success" />
            AI software factory
          </p>
          <h1 className="text-heading text-balance text-text sm:text-title">
            Issues in. Reviewed pull requests out. Humans on the judgment calls.
          </h1>
          <p className="max-w-[80ch] text-body text-pretty text-text-muted">
            Shipyard takes GitHub issues through intake, spec, build, a deterministic gate and
            specialist reviewers. Scripts verify, agents judge, and every step shows up live.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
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
        </div>
      </header>

      <Suspense fallback={<OverviewLiveSkeleton />}>
        <OverviewLive />
      </Suspense>
    </PageContainer>
  )
}
