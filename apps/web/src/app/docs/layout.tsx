import { ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { DocsNav } from "@/components/docs/docs-nav"
import { GUIDE } from "@/content/docs.generated"

/** Documentation pages: a fixed index on the left, the text at a reading width beside it. */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside aria-label="Documentation index" className="hidden w-76 shrink-0 border-r lg:block">
        <div className="sticky top-(--topbar-height) max-h-[calc(100dvh-var(--topbar-height))] [scrollbar-width:thin] overflow-y-auto gutter-x py-6">
          <DocsNav toc={GUIDE.toc} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <details className="group border-b lg:hidden">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 gutter-x py-2 text-label font-medium text-text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden
              className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none"
            />
            Contents
          </summary>
          <div className="gutter-x pb-5">
            <DocsNav toc={GUIDE.toc} />
          </div>
        </details>
        {children}
      </div>
    </div>
  )
}
