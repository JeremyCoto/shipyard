import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { SidebarStageLinks } from "../sidebar-stage-links"

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

describe("SidebarStageLinks", () => {
  it("names each count for screen readers", () => {
    const html = renderToStaticMarkup(
      <SidebarStageLinks
        stages={[
          { id: "intake", label: "Intake", count: 1 },
          { id: "done", label: "Done", count: 5 },
        ]}
      />,
    )
    expect(html).toContain('1<span class="sr-only"> job</span>')
    expect(html).toContain('5<span class="sr-only"> jobs</span>')
  })

  it("keeps every link when the counts could not be read, and says so", () => {
    const html = renderToStaticMarkup(
      <SidebarStageLinks
        stages={[
          { id: "intake", label: "Intake", count: null },
          { id: "needs_human", label: "Needs human", count: null },
        ]}
      />,
    )
    expect(html).toContain('href="/board?column=intake"')
    expect(html).toContain('href="/board?column=needs_human"')
    expect(html.match(/count unavailable/g)).toHaveLength(2)
    // Unknown is not urgent: no red badge or dot without a number behind it.
    expect(html).not.toContain("bg-danger")
  })
})
