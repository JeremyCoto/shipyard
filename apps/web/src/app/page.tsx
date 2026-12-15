import { ArrowRight, Bot, PlayCircle, ShieldCheck, Sparkles, UserCheck } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { PageContainer } from "@/components/layout/page-container"
import { Panel } from "@/components/layout/panel"
import { OverviewLive, OverviewLiveSkeleton } from "@/components/overview/overview-live"
import { JsonLd } from "@/components/seo/json-ld"
import { Button } from "@/components/ui/button"
import { IntentLink } from "@/components/layout/intent-link"
import { SOURCE_URL } from "@/lib/nav"
import { SITE_DESCRIPTION, siteJsonLd } from "@/lib/structured-data"
import { env } from "@/server/env"

export const metadata: Metadata = {
  title: { absolute: "Shipyard — AI Software Factory" },
  description: SITE_DESCRIPTION,
}

const STEPS = [
  {
    icon: Sparkles,
    title: "Label an issue",
    body: "Someone with triage rights adds the factory label. Intake decides if it is worth building and how risky it is.",
  },
  {
    icon: Bot,
    title: "Agents spec and build",
    body: "A spec writer sets checkable acceptance criteria; a builder writes code and tests on its own branch.",
  },
  {
    icon: ShieldCheck,
    title: "Scripts gate, agents review",
    body: "Lint, typecheck, tests and build must pass before any reviewer looks. Failures loop back, three rounds at most.",
  },
  {
    icon: UserCheck,
    title: "Merge or ask a human",
    body: "The approver merges only what it would ship itself. Anything touching auth, money or deploys goes to a person.",
  },
] as const

// The hero and the explainer are static and paint at once; only the live sections wait for data.
export default function OverviewPage() {
  return (
    <PageContainer>
      <JsonLd data={siteJsonLd({ siteUrl: env.NEXT_PUBLIC_SITE_URL, sourceUrl: SOURCE_URL })} />
      <section
        aria-labelledby="hero"
        className="relative overflow-hidden rounded-2xl border bg-surface px-6 py-10 shadow-panel sm:px-10 sm:py-12 lg:py-16"
      >
        {/* A faint grid, fading out to the right, gives the hero depth without color. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] [mask-image:linear-gradient(to_left,black,transparent_70%)] bg-[size:32px_32px]"
        />
        <div className="relative flex max-w-3xl flex-col gap-6">
          <p className="inline-flex h-7 w-fit items-center gap-2 rounded-full border border-(--hairline-strong) bg-bg/60 px-3 font-mono text-footnote text-text-muted">
            <span aria-hidden className="size-2 rounded-full bg-success" />
            AI software factory
          </p>
          <h1
            id="hero"
            className="text-title text-balance text-text sm:text-display lg:text-display-lg"
          >
            Issues in. Reviewed pull requests out. Humans on the judgment calls.
          </h1>
          <p className="max-w-2xl text-body text-pretty text-text-muted sm:text-headline sm:font-normal sm:tracking-normal">
            Shipyard takes GitHub issues through intake, spec, build, a deterministic gate and
            specialist reviewers. Scripts verify the work, agents judge it, and every step shows up
            here as it happens.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <IntentLink href="/replay">
                <PlayCircle aria-hidden />
                Watch a replay
              </IntentLink>
            </Button>
            <Button asChild size="lg" variant="outline">
              <IntentLink href="/board">
                Open the live board
                <ArrowRight aria-hidden />
              </IntentLink>
            </Button>
          </div>
        </div>
      </section>

      <Suspense fallback={<OverviewLiveSkeleton />}>
        <OverviewLive />
      </Suspense>

      <Panel
        title="How it works"
        titleId="how"
        description="Scripts run the line. Agents do the judgment. Code moves jobs between stages and refuses any illegal move."
        flush
      >
        <ol className="grid divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-3 p-5 sm:p-6">
              <span className="flex items-center gap-2 font-mono text-caption text-text-faint">
                <span className="flex size-8 items-center justify-center rounded-lg border bg-raised text-text shadow-card">
                  <step.icon aria-hidden className="size-4" />
                </span>
                Step {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-body font-semibold text-text">{step.title}</h3>
              <p className="text-label text-pretty text-text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Panel>
    </PageContainer>
  )
}
