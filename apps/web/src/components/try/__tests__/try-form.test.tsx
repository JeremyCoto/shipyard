import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/app/try/actions", () => ({ submitTry: vi.fn() }))

const { TryForm } = await import("../try-form")
const { TooltipProvider } = await import("@/components/ui/tooltip")

const NOW = new Date("2026-12-23T22:52:00Z")

describe("the Try it form", () => {
  it("picks nothing for the visitor, so the button waits for a choice", () => {
    const html = renderToStaticMarkup(<TryForm blockedReason={null} retryAt={null} now={NOW} />)
    expect(html.match(/type="radio"/g)).toHaveLength(6)
    expect(html).not.toMatch(/checked=""/)
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/)
    expect(html).toContain("Pick a request to open it.")
  })

  it("says when the visitor can ask again, relative and in their zone", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <TryForm
          blockedReason="You already have a request from the last 24 hours."
          retryAt="2026-12-24T21:52:00Z"
          now={NOW}
        />
      </TooltipProvider>,
    )
    // The server knows no zone, so it renders UTC; the browser switches to the visitor's own.
    expect(html).toContain("You can ask again ")
    expect(html).toContain("in 23 h · Dec 24, 21:52 UTC")
    expect(html).toContain('dateTime="2026-12-24T21:52:00Z"')
  })
})
