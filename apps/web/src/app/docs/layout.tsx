import { ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { DocsNav } from "@/components/docs/docs-nav"
import { GUIDE } from "@/content/docs.generated"

const RAIL =
  "sticky top-(--topbar-height) max-h-[calc(100dvh-var(--topbar-height))] [scrollbar-width:thin] overflow-y-auto gutter-x py-6"

/**
 * Documentation pages: the guide's index on the left and the text at a reading width beside it.
 * On a wide screen the decision records move to a rail on the right, which takes the width the
 * text does not need, so no strip is left empty.
 */
export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,50rem)_minmax(19rem,1fr)]">
      <aside aria-label="Documentation index" className="hidden border-r lg:block">
        <div className={RAIL}>
          <div className="xl:hidden">
            <DocsNav toc={GUIDE.toc} />
          </div>
          <div className="hidden xl:block">
            <DocsNav toc={GUIDE.toc} show="guide" />
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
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
      <aside aria-label="Decision records index" className="hidden border-l xl:block">
        <div className={RAIL}>
          <DocsNav toc={GUIDE.toc} show="decisions" />
        </div>
      </aside>
    </div>
  )
}
