import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { queueNotice } from "@/lib/queue"
import { QueuedPanel } from "../queued-panel"

describe("QueuedPanel", () => {
  it("names the reason and how long the job has waited, as a labelled region", () => {
    const html = renderToStaticMarkup(
      <QueuedPanel
        notice={queueNotice({ paused: true, concurrency: 2, spendCapReached: false })}
        since="2026-12-16T10:00:00Z"
        now={new Date("2026-12-16T10:05:00Z")}
      />,
    )
    expect(html).toContain('aria-labelledby="queued"')
    expect(html).toContain("Queued · The factory is paused")
    expect(html).toContain("resumes the factory")
    expect(html).toContain("for 5m")
  })
})
