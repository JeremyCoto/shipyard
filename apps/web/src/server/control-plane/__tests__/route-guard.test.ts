import { NextResponse } from "next/server"
import { describe, expect, it } from "vitest"
import { readJson, requestIdOf } from "../api"
import { guarded } from "../route-guard"
import { ControlPlaneUnavailable, runnerDeps } from "../runtime"

const request = (headers: Record<string, string> = {}) =>
  new Request("https://shipyard.test/api/x", { headers })

describe("control-plane routes", () => {
  it("answers 503 on a deployment that does not act (previews, ADR-013)", async () => {
    const res = await guarded(request({ "x-vercel-id": "iad1::abc" }), "test", () =>
      Promise.resolve(runnerDeps() as never),
    )
    expect(res.status).toBe(503)
    expect(res.headers.get("X-Request-Id")).toBe("iad1::abc")
    expect(await res.json()).toEqual({
      error: {
        code: "not_acting",
        message: "This deployment does not process jobs",
        requestId: "iad1::abc",
      },
    })
  })

  it("turns any other failure into a typed 500 without the error's text", async () => {
    const res = await guarded(request(), "test", () => Promise.reject(new Error("secret detail")))
    expect(res.status).toBe(500)
    const body = (await res.json()) as { error: { code: string; message: string } }
    expect(body.error.code).toBe("internal_error")
    expect(JSON.stringify(body)).not.toContain("secret detail")
  })

  it("passes a handler's own answer through", async () => {
    const res = await guarded(request(), "test", () =>
      Promise.resolve(NextResponse.json({ fine: true })),
    )
    expect(await res.json()).toEqual({ fine: true })
    expect(new ControlPlaneUnavailable("not_installed", "x").code).toBe("not_installed")
  })

  it("reads capped JSON bodies and makes up a request id when Vercel gives none", async () => {
    expect(requestIdOf(request())).toMatch(/^[0-9a-f-]{36}$/)
    const post = (body: string, headers: Record<string, string> = {}) =>
      new Request("https://x", { method: "POST", body, headers })
    expect(await readJson(post('{"a":1}'), 100)).toEqual({ a: 1 })
    expect(await readJson(post("nope"), 100)).toBeNull()
    expect(await readJson(post('{"a":"long"}'), 5)).toBeNull()
    expect(await readJson(post("{}", { "content-length": "500" }), 100)).toBeNull()
  })
})
