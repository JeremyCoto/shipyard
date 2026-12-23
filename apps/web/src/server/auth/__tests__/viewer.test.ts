import { describe, expect, it } from "vitest"
import { safeReturnPath } from "../return-path"
import { viewerFromUser } from "../viewer"

const USER_ID = "8c1f2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b"

function user(identities: unknown[], extra: Record<string, unknown> = {}) {
  return { id: USER_ID, identities, ...extra }
}

const github = (data: Record<string, unknown>) => ({ provider: "github", identity_data: data })

describe("viewerFromUser", () => {
  it("reads the GitHub id and login from the identity Supabase manages", () => {
    const viewer = viewerFromUser(
      user([
        github({
          provider_id: "1234567",
          user_name: "octo-cat",
          avatar_url: "https://avatars.githubusercontent.com/u/1234567",
        }),
      ]),
    )
    expect(viewer).toEqual({
      userId: USER_ID,
      githubId: 1234567,
      login: "octo-cat",
      avatarUrl: "https://avatars.githubusercontent.com/u/1234567",
    })
  })

  it("ignores user_metadata, which the user can edit", () => {
    const viewer = viewerFromUser(
      user([github({ provider_id: "1", user_name: "someone" })], {
        user_metadata: { user_name: "JeremyCoto", provider_id: "999" },
      }),
    )
    expect(viewer).toMatchObject({ githubId: 1, login: "someone", avatarUrl: null })
  })

  it("skips identities from other providers and malformed GitHub data", () => {
    expect(
      viewerFromUser(
        user([
          { provider: "email", identity_data: { email: "a@b.c" } },
          github({ provider_id: "not-a-number", user_name: "x" }),
          github({ provider_id: "5", user_name: "bad login!" }),
        ]),
      ),
    ).toBeNull()
    expect(
      viewerFromUser(user([{ provider: "email" }, github({ provider_id: "5", user_name: "ok" })])),
    ).toMatchObject({ githubId: 5, login: "ok" })
  })

  it("answers null for no user, no identities or an invalid id", () => {
    expect(viewerFromUser(null)).toBeNull()
    expect(viewerFromUser({ id: USER_ID })).toBeNull()
    expect(viewerFromUser({ id: "nope", identities: [] })).toBeNull()
  })
})

describe("safeReturnPath", () => {
  it("allows only the pages that need sign-in", () => {
    expect(safeReturnPath("/operator")).toBe("/operator")
    expect(safeReturnPath("/try")).toBe("/try")
  })

  it.each(["https://evil.example", "//evil.example", "/board", "/try/../x", null, 42])(
    "sends %j back to /try",
    (value) => {
      expect(safeReturnPath(value)).toBe("/try")
    },
  )
})
