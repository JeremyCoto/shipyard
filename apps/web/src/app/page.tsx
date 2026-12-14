import { ArrowRight, Bot, PlayCircle, ShieldCheck, Sparkles, UserCheck } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { PageContainer } from "@/components/layout/page-container"
import { Panel } from "@/components/layout/panel"
import { OverviewLive, OverviewLiveSkeleton } from "@/components/overview/overview-live"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: { absolute: "Shipyard — AI Software Factory" },
  description:
    "Issues in. Reviewed pull requests out. Humans on the judgment calls. A live, multi-agent software factory with a deterministic gate.",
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
      <section
        aria-labelledby="hero"
        className="relative overflow-hidden rounded-xl border bg-surface px-6 py-8 shadow-raised sm:px-8 sm:py-10"
      >
        {/* A faint grid, fading out to the right, gives the hero depth without color. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] [mask-image:linear-gradient(to_left,black,transparent_70%)] bg-[size:32px_32px]"
        />
        <div className="relative flex max-w-3xl flex-col gap-5">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border bg-bg/60 px-2.5 py-1 font-mono text-2xs text-text-muted">
            <span aria-hidden className="size-1.5 rounded-full bg-success" />
            AI software factory
          </p>
          <h1
            id="hero"
            className="text-3xl font-semibold tracking-tight text-balance text-text sm:text-4xl lg:text-5xl"
          >
            Issues in. Reviewed pull requests out. Humans on the judgment calls.
          </h1>
          <p className="max-w-2xl text-sm text-pretty text-text-muted sm:text-base">
            Shipyard takes GitHub issues through intake, spec, build, a deterministic gate and
            specialist reviewers. Scripts verify the work, agents judge it, and every step shows up
            here as it happens.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/replay">
                <PlayCircle aria-hidden />
                Watch a replay
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/board">
                Open the live board
                <ArrowRight aria-hidden />
              </Link>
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
            <li key={step.title} className="flex flex-col gap-2.5 p-4 sm:p-5">
              <span className="flex items-center gap-2 font-mono text-2xs text-text-faint">
                <span className="flex size-7 items-center justify-center rounded-md border bg-raised text-text">
                  <step.icon aria-hidden className="size-3.5" />
                </span>
                Step {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-sm font-semibold text-text">{step.title}</h3>
              <p className="text-sm text-text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Panel>
    </PageContainer>
  )
}
