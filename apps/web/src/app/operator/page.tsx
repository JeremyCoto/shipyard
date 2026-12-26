import { ShieldOff } from "lucide-react"
import type { Metadata } from "next"
import { connection } from "next/server"
import { OperatorScope } from "@/components/operator/operator-scope"
import { SignInPanel } from "@/components/auth/sign-in-panel"
import { ViewerBar } from "@/components/auth/viewer-bar"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { OperatorStatus } from "@/components/operator/operator-status"
import { DeadEffects, RecentDeliveries } from "@/components/operator/operator-tables"
import { KillSwitch, NumberSetting } from "@/components/operator/setting-form"
import { EmptyState } from "@/components/states/empty-state"
import { getDb } from "@/server/db"
import { operatorAccess } from "@/server/operator/access"
import { operatorSnapshot } from "@/server/operator/service"

export const metadata: Metadata = {
  title: "Operator",
  description: "The factory's controls: kill switch, capacity, budgets and failed effects.",
  robots: { index: false, follow: false },
}

interface OperatorPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const HEADER = {
  title: "Operator",
  description:
    "Kill switch, capacity and budgets, plus the effects and deliveries that need a look.",
}

export default async function OperatorPage({ searchParams }: OperatorPageProps) {
  await connection()
  const [access, params] = await Promise.all([operatorAccess(), searchParams])

  if (access.kind === "signed_out") {
    return (
      <PageContainer>
        <PageHeader {...HEADER} />
        <Section title="Sign in" titleId="operator-sign-in">
          <SignInPanel
            next="/operator"
            problem={typeof params.auth === "string" ? params.auth : undefined}
            reason="These controls are for the factory's operator. Sign in with GitHub to continue."
          />
        </Section>
        <Section title="What this page holds" titleId="operator-scope" flush>
          <div className="border-t gutter-x">
            <OperatorScope />
          </div>
        </Section>
      </PageContainer>
    )
  }
  if (access.kind !== "operator") {
    return (
      <PageContainer>
        <PageHeader
          {...HEADER}
          actions={<ViewerBar login={access.viewer.login} next="/operator" />}
        />
        <div className="gutter-x py-8">
          <EmptyState
            headingLevel={2}
            icon={ShieldOff}
            title={
              access.kind === "denied"
                ? "Only the operator can open this page"
                : "Not available here"
            }
            description={
              access.kind === "denied"
                ? "Your account can watch every job, but the factory's controls stay with its operator."
                : "Operator controls run only on the production deployment."
            }
          />
        </div>
      </PageContainer>
    )
  }

  const snap = await operatorSnapshot(getDb())
  const now = new Date()
  const { settings } = snap
  return (
    <PageContainer>
      <PageHeader
        {...HEADER}
        actions={<ViewerBar login={access.viewer.login} next="/operator" />}
      />
      <Section title="Now" titleId="operator-now" flush>
        <OperatorStatus snapshot={snap} />
      </Section>
      <Section
        title="Controls"
        titleId="operator-controls"
        description="Each change is saved on its own and logged with your login."
      >
        <div className="grid gap-x-8 divide-y md:grid-cols-2 md:divide-y-0 xl:grid-cols-4">
          <KillSwitch paused={settings.paused} />
          <NumberSetting
            field="concurrency"
            label="Concurrency"
            hint="Jobs that may run at the same time (1–20)."
            value={settings.concurrency}
            min={1}
            max={20}
            step={1}
          />
          <NumberSetting
            field="dailyBudgetUsd"
            label="Daily budget"
            hint="Model spend allowed per UTC day before new jobs wait."
            value={settings.dailyBudgetUsd}
            min={0.01}
            max={100}
            step={0.01}
            prefix="$"
          />
          <NumberSetting
            field="totalBudgetUsd"
            label="Total cap"
            hint="Lifetime model spend. Past it, new jobs wait until it is raised."
            value={settings.totalBudgetUsd ?? 5}
            min={0.01}
            max={100}
            step={0.01}
            prefix="$"
          />
        </div>
      </Section>
      <Section
        title="Dead effects"
        titleId="operator-dead"
        description="GitHub calls that failed every attempt."
      >
        <DeadEffects rows={snap.dead} now={now} />
      </Section>
      <Section
        title="Recent deliveries"
        titleId="operator-deliveries"
        description="Webhooks GitHub sent, newest first."
      >
        <RecentDeliveries rows={snap.deliveries} now={now} />
      </Section>
    </PageContainer>
  )
}
