import { describe, expect, it } from "vitest"
import { queueNotice } from "../queue"

describe("queueNotice", () => {
  it("says the factory is paused, whatever the capacity", () => {
    expect(queueNotice({ paused: true, concurrency: 2, spendCapReached: true }).title).toBe(
      "The factory is paused",
    )
  })

  it("explains the concurrency cap when the factory runs", () => {
    expect(queueNotice({ paused: false, concurrency: 2, spendCapReached: false }).detail).toContain(
      "Up to 2 jobs run at once",
    )
    expect(queueNotice({ paused: false, concurrency: 1, spendCapReached: false }).detail).toContain(
      "Up to 1 job runs at once",
    )
  })
  it("names the total spending cap before capacity", () => {
    expect(queueNotice({ paused: false, concurrency: 2, spendCapReached: true })).toEqual({
      title: "The spending cap is reached",
      detail: expect.stringContaining("raises it") as string,
    })
  })
})
