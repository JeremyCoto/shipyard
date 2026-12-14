import { ArrowRight, Bot, PlayCircle, ShieldCheck, Sparkles, UserCheck } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { PageHeader } from "@/components/layout/page-header"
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
    <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-10 sm:px-6 sm:py-14">
      <section aria-labelledby="hero" className="flex flex-col gap-6">
        <p className="font-mono text-xs text-text-muted">AI software factory · live</p>
        <h1
          id="hero"
          className="max-w-4xl text-4xl font-semibold tracking-tight text-balance text-text sm:text-5xl"
        >
          Issues in. Reviewed pull requests out. Humans on the judgment calls.
        </h1>
        <p className="max-w-2xl text-base text-pretty text-text-muted sm:text-lg">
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
      </section>

      <Suspense fallback={<OverviewLiveSkeleton />}>
        <OverviewLive />
      </Suspense>

      <section aria-labelledby="how" className="flex flex-col gap-6">
        <PageHeader
          eyebrow="How it works"
          title={<span id="how">Scripts run the line. Agents do the judgment.</span>}
          level={2}
          description="Each agent reads files, writes exactly one artifact with a parseable header and answers in one line. Code moves jobs between stages and refuses any illegal move."
        />
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-3 rounded-2xl border bg-surface p-5">
              <span className="flex items-center gap-2 font-mono text-xs text-text-muted">
                <step.icon aria-hidden className="size-4 text-accent" />
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-sm font-semibold text-text">{step.title}</h3>
              <p className="text-sm text-text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
