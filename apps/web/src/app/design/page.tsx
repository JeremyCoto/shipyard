import * as artifacts from "@shipyard/core/fixtures"
import { Inbox } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import type { ReactNode } from "react"
import { ArtifactViewer } from "@/components/artifact/artifact-viewer"
import { StageColumn } from "@/components/board/stage-column"
import { CostPill } from "@/components/job/cost-pill"
import { JobCard } from "@/components/job/job-card"
import { RiskBadge } from "@/components/job/risk-badge"
import { SampleBadge } from "@/components/job/sample-badge"
import { StageBadge } from "@/components/job/stage-badge"
import { Timeline } from "@/components/job/timeline"
import { VerdictChip } from "@/components/job/verdict-chip"
import { MetricTile } from "@/components/metrics/metric-tile"
import { EmptyState } from "@/components/states/empty-state"
import { CardListSkeleton, MetricTileSkeleton } from "@/components/states/skeletons"
import { Button } from "@/components/ui/button"
import { contrastRatio } from "@/lib/contrast"
import { BOARD_COLUMNS, COLUMN_COPY } from "@/lib/stages"
import { isDesignPageEnabled } from "@/server/env"
import { DESIGN_JOBS, DESIGN_NOW, DESIGN_TIMELINE } from "./fixtures"
import { ErrorExample, ToastExample } from "./interactive-examples"
import { PALETTE } from "@/lib/palette"
import { PipelineExample } from "./pipeline-example"

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
}

const SWATCHES = Object.entries(PALETTE)

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-headline font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  )
}

export default async function DesignPage() {
  await connection()
  if (!isDesignPageEnabled()) notFound()

  return (
    <div className="flex w-full flex-col gap-14 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-2">
        <p className="font-mono text-footnote text-text-muted">internal · not indexed</p>
        <h1 className="text-title">Graphite design system</h1>
        <p className="max-w-2xl text-text-muted">
          Every component and state used by the dashboard, rendered with sample data. Color is
          reserved for state.
        </p>
      </header>

      <Section id="tokens" title="Tokens">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SWATCHES.map(([name, hex]) => (
            <li key={name} className="flex flex-col gap-2 rounded-xl border bg-surface p-3">
              <span aria-hidden className="h-10 rounded-md border" style={{ background: hex }} />
              <span className="font-mono text-footnote text-text">--{name}</span>
              <span className="font-mono text-caption text-text-muted">
                {hex} · {contrastRatio(hex, PALETTE.bg).toFixed(1)}:1 on bg
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="type" title="Typography">
        <div className="flex flex-col gap-2">
          <p className="text-display text-balance">Issues in. Reviewed pull requests out.</p>
          <p className="text-headline">Humans on the judgment calls.</p>
          <p className="text-label text-text-muted">
            Body text in Geist Sans, muted for secondary copy.
          </p>
          <p className="font-mono text-label text-text tabular-nums">
            #904 · 3f9a1c2 · $2.051 · 12m 30s
          </p>
        </div>
      </Section>

      <Section id="pipeline" title="Pipeline diagram">
        <PipelineExample jobs={DESIGN_JOBS} />
      </Section>

      <Section id="badges" title="Badges and chips">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              "queued",
              "intake",
              "needs_info",
              "build",
              "review",
              "needs_human",
              "merged",
              "rejected",
            ] as const
          ).map((s) => (
            <StageBadge key={s} stage={s} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge risk="low" />
          <RiskBadge risk="medium" />
          <RiskBadge risk="high" />
          <SampleBadge />
          <CostPill usd={0.042} />
          <CostPill usd={3.5} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VerdictChip chip={{ check: "gate", verdict: "pass" }} />
          <VerdictChip chip={{ check: "gate", verdict: "fail" }} />
          <VerdictChip chip={{ check: "code", verdict: "changes" }} />
          <VerdictChip chip={{ check: "security", verdict: "running" }} />
          <VerdictChip chip={{ check: "ux", verdict: "pending" }} />
          <VerdictChip chip={{ check: "ui", verdict: "pass" }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button>Watch a replay</Button>
          <Button variant="outline">Try it</Button>
          <Button variant="ghost">Cancel</Button>
          <ToastExample />
        </div>
      </Section>

      <Section id="board" title="Board columns and job cards">
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
          {BOARD_COLUMNS.map((column) => {
            const jobs = DESIGN_JOBS.filter((j) =>
              (column.stages as readonly string[]).includes(j.stage),
            )
            return (
              <StageColumn
                key={column.id}
                id={column.id}
                label={column.label}
                summary={COLUMN_COPY[column.id].summary}
                hint={COLUMN_COPY[column.id].hint}
                count={jobs.length}
                urgent={column.id === "needs_human"}
              >
                {jobs.map((j) => (
                  <JobCard key={j.id} job={j} now={DESIGN_NOW} />
                ))}
              </StageColumn>
            )
          })}
        </div>
      </Section>

      <Section id="metrics" title="Metrics">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricTile
            label="Jobs"
            value={24}
            format="count"
            hint="Real jobs only. Samples are excluded."
            series={[2, 3, 3, 5, 4, 7, 6]}
          />
          <MetricTile
            label="Auto-merged"
            value={58}
            format="percent"
            hint="Merged without a person."
            series={[40, 45, 50, 48, 55, 57, 58]}
          />
          <MetricTile
            label="Avg cost per job"
            value={1.84}
            format="usd"
            hint="All agent runs, finished jobs."
          />
          <MetricTile
            label="Median lead time"
            value={null}
            format="duration"
            hint="Label to merge. No merged jobs yet."
          />
        </div>
      </Section>

      <Section id="job" title="Timeline and artifacts">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Timeline entries={DESIGN_TIMELINE} />
          <div className="flex flex-col gap-3">
            <ArtifactViewer
              kind="intake"
              round={1}
              headline="ACCEPT · low"
              summary={[
                "Accepted as a small UI change",
                "Persist the choice in localStorage",
                "UX and UI reviewers will run",
              ]}
              content={artifacts.intakeAccept}
            />
            <ArtifactViewer
              kind="review_ux"
              round={1}
              headline="CHANGES"
              summary={[
                "One accessibility gap blocks this",
                "The toggle has no accessible name",
                "Fix: add aria-label",
              ]}
              content={artifacts.reviewChanges}
            />
          </div>
        </div>
      </Section>

      <Section id="states" title="Loading, empty and error states">
        <div className="grid gap-4 lg:grid-cols-3">
          {/* A specimen: it stays a skeleton, nothing is loading here. */}
          <div data-specimen className="flex flex-col gap-3">
            <CardListSkeleton count={2} />
            <MetricTileSkeleton />
          </div>
          <EmptyState
            icon={Inbox}
            title="No jobs yet"
            description="When an issue gets the factory label, it shows up here within seconds. Watch a replay in the meantime."
            action={
              <Button variant="outline" size="sm">
                Watch a replay
              </Button>
            }
          />
          <ErrorExample />
        </div>
      </Section>
    </div>
  )
}
