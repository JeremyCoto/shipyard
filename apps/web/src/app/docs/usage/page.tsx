import type { Metadata } from "next"
import { DocMarkdown } from "@/components/docs/doc-markdown"
import { PageContainer } from "@/components/layout/page-container"
import { PageHeader } from "@/components/layout/page-header"
import { Section } from "@/components/layout/section"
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
      <Section>
        <article aria-label={GUIDE.title} className="max-w-[45rem] xl:max-w-none">
          <DocMarkdown source={GUIDE.body} base="docs" />
        </article>
      </Section>
    </PageContainer>
  )
}
