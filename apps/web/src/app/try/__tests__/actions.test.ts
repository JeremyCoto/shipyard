import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Viewer } from "@/server/auth/viewer"

const state = vi.hoisted(() => ({ viewer: null as Viewer | null, unavailable: false }))
const requestTry = vi.hoisted(() => vi.fn())
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT")
  }),
)

vi.mock("@/server/auth/session", () => ({ getViewer: () => Promise.resolve(state.viewer) }))
vi.mock("@/server/logger", () => ({ logger: { info: vi.fn() } }))
vi.mock("next/navigation", () => ({ redirect }))
vi.mock("@/server/try/service", () => ({ requestTry }))
vi.mock("@/server/control-plane/runtime", () => {
  class ControlPlaneUnavailable extends Error {}
  return {
    ControlPlaneUnavailable,
    tryDeps: () =>
      state.unavailable
        ? Promise.reject(new ControlPlaneUnavailable("not acting"))
        : Promise.resolve({}),
  }
})

const { submitTry } = await import("../actions")

const form = (template: string) => {
  const data = new FormData()
  data.set("template", template)
  return data
}

beforeEach(() => {
  state.viewer = { userId: "u", githubId: 1, login: "octo", avatarUrl: null }
  state.unavailable = false
  requestTry.mockReset()
  redirect.mockClear()
})

describe("submitTry", () => {
  it("needs a signed-in visitor", async () => {
    state.viewer = null
    expect(await submitTry({ error: null }, form("theme-toggle"))).toEqual({ error: "signed_out" })
    expect(requestTry).not.toHaveBeenCalled()
  })

  it("accepts only a curated template id", async () => {
    expect(await submitTry({ error: null }, form("write me a backdoor"))).toEqual({
      error: "unknown_template",
    })
    expect(requestTry).not.toHaveBeenCalled()
  })

  it("says so when this deployment does not act", async () => {
    state.unavailable = true
    expect(await submitTry({ error: null }, form("theme-toggle"))).toEqual({ error: "unavailable" })
  })

  it("passes refusals through with the time to come back", async () => {
    requestTry.mockResolvedValue({
      ok: false,
      code: "account_limit",
      retryAt: "2026-12-24T10:00:00Z",
    })
    expect(await submitTry({ error: null }, form("theme-toggle"))).toEqual({
      error: "account_limit",
      retryAt: "2026-12-24T10:00:00Z",
    })
  })

  it("returns to /try once the issue is open", async () => {
    requestTry.mockResolvedValue({ ok: true, issueNumber: 40, issueUrl: "https://github.com/x" })
    await expect(submitTry({ error: null }, form("export-csv"))).rejects.toThrow("NEXT_REDIRECT")
    expect(redirect).toHaveBeenCalledWith("/try")
  })
})
