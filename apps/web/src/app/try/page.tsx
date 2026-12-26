import type { Metadata } from "next"
import { connection } from "next/server"
import { SignInPanel } from "@/components/auth/sign-in-panel"
import { ViewerBar } from "@/components/auth/viewer-bar"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
import { FactoryStatus } from "@/components/try/factory-status"
import { RequestStatus } from "@/components/try/request-status"
import { TryForm } from "@/components/try/try-form"
import { tryErrorMessage } from "@/components/try/try-messages"
import { TRY_LIMITS } from "@/lib/try/templates"
import { getViewer } from "@/server/auth/session"
import { getDb } from "@/server/db"
import { tryPageData } from "@/server/try/view"

export const metadata: Metadata = {
  title: "Try it",
  description:
    "Pick a curated request and watch Shipyard turn it into a reviewed pull request, live.",
}

interface TryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function TryPage({ searchParams }: TryPageProps) {
  await connection()
  const [viewer, params] = await Promise.all([getViewer(), searchParams])
  const data = await tryPageData(getDb(), viewer)
  const now = new Date()
  const blockedReason = !viewer
    ? "Sign in with GitHub first."
    : data.availability
      ? tryErrorMessage(data.availability)
      : data.retryAt
        ? tryErrorMessage("account_limit")
        : null

  return (
    <PageContainer>
      <PageHeader
        title="Try it"
        description="Pick a curated request. Shipyard opens it as an issue in the playground, and you watch the factory build, review and merge it, live."
        actions={viewer ? <ViewerBar login={viewer.login} next="/try" /> : null}
      />
      <Section title="The factory now" titleId="try-status" flush>
        <FactoryStatus
          availability={data.availability}
          requestsToday={data.requestsToday}
          signedIn={viewer !== null}
          retryAt={data.retryAt}
          now={now}
        />
      </Section>
      {data.request ? (
        <Section title="Your request" titleId="try-request">
          <RequestStatus request={data.request} now={now} />
        </Section>
      ) : null}
      <Section
        title="Pick a request"
        titleId="try-pick"
        description="Curated requests only: nothing you type reaches an agent."
      >
        <div className="flex flex-col gap-6">
          {viewer ? null : (
            <SignInPanel
              next="/try"
              problem={typeof params.auth === "string" ? params.auth : undefined}
              reason={`Signing in lets Shipyard hold you to one request every ${String(TRY_LIMITS.perAccountHours)} hours. GitHub shares only your public profile; Shipyard keeps your login and the request you picked.`}
            />
          )}
          <TryForm
            blockedReason={blockedReason}
            retryAt={viewer && !data.availability ? data.retryAt : null}
            now={now}
          />
        </div>
      </Section>
      <Section title="What happens next" titleId="try-next">
        <ol className="grid gap-x-8 gap-y-3 text-label text-pretty text-text-muted md:grid-cols-2 xl:grid-cols-4">
          <li>
            <span className="font-medium text-text">1. A public issue.</span> Shipyard opens it in
            the playground repository under its own account, with your login on it.
          </li>
          <li>
            <span className="font-medium text-text">2. Intake decides.</span> It accepts the
            request, or explains why it rejects it. The out-of-scope one is rejected on purpose.
          </li>
          <li>
            <span className="font-medium text-text">3. Built and checked.</span> A builder writes
            the change; the gate and the reviewers check it, and send it back when needed.
          </li>
          <li>
            <span className="font-medium text-text">4. Merged or escalated.</span> Low and medium
            risk changes merge on their own; anything riskier waits for a person.
          </li>
        </ol>
      </Section>
    </PageContainer>
  )
}
