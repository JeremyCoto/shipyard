import { http, HttpResponse } from "msw"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { API, app, server } from "./helpers"

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" })
})
afterEach(() => {
  server.resetHandlers()
})
afterAll(() => {
  server.close()
})

describe("pushToken", () => {
  it("asks GitHub for a token limited to one repository's contents", async () => {
    let sent: unknown
    let auth = ""
    server.use(
      http.post(`${API}/app/installations/42/access_tokens`, async ({ request }) => {
        sent = await request.json()
        auth = request.headers.get("authorization") ?? ""
        return HttpResponse.json(
          { token: "ghs_push", expires_at: "2026-12-20T05:00:00Z", permissions: {} },
          { status: 201 },
        )
      }),
    )
    expect(await app().pushToken(42, 777)).toEqual({
      token: "ghs_push",
      expiresAt: "2026-12-20T05:00:00Z",
    })
    expect(sent).toEqual({ repository_ids: [777], permissions: { contents: "write" } })
    // Signed as the App itself (a JWT), not with an installation token.
    expect(auth).toMatch(/^bearer ey/i)
  })
})
