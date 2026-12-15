import type { Metadata } from "next"
import { DocMarkdown } from "@/components/docs/doc-markdown"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Panel } from "@/components/layout/panel"
import { GUIDE } from "@/content/docs.generated"

export const metadata: Metadata = {
  title: "Usage guide",
  description: "What Shipyard does, what each page shows, and how to run and change the project.",
}

export default function UsageGuidePage() {
  return (
    <PageContainer>
      <PageHeader
        title={GUIDE.title}
        description="What the factory does, what each page shows, and how to run it on your machine."
      />
      <Panel bodyClassName="p-6 sm:p-8 lg:p-10">
        <article aria-label={GUIDE.title} className="mx-auto max-w-3xl">
          <DocMarkdown source={GUIDE.body} />
        </article>
      </Panel>
    </PageContainer>
  )
}
