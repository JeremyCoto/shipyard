import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { OperatorAccess } from "@/server/operator/access"

const access = vi.hoisted(() => {
  const holder: { current: OperatorAccess } = { current: { kind: "signed_out" } }
  return holder
})
const snapshot = vi.hoisted(() => vi.fn())

vi.mock("next/server", () => ({ connection: () => Promise.resolve() }))
vi.mock("@/server/operator/access", () => ({
  operatorAccess: () => Promise.resolve(access.current),
}))
vi.mock("@/server/operator/service", () => ({ operatorSnapshot: snapshot }))
vi.mock("@/server/db", () => ({ getDb: () => ({}) }))
vi.mock("@/components/auth/sign-in-panel", () => ({ SignInPanel: () => <p>sign-in</p> }))
vi.mock("@/components/auth/viewer-bar", () => ({
  ViewerBar: ({ login }: { login: string }) => <p>@{login}</p>,
}))

const { default: OperatorPage } = await import("../page")

const someone = { userId: "u2", githubId: 555, login: "someone", avatarUrl: null }

async function render() {
  const page = await OperatorPage({ searchParams: Promise.resolve({}) })
  return renderToStaticMarkup(page)
}

beforeEach(() => {
  snapshot.mockReset()
})

describe("operator page", () => {
  it("shows a signed-in account that is not the operator no data and no control", async () => {
    access.current = { kind: "denied", viewer: someone }
    const html = await render()
    expect(html).toContain("Only the operator can open this page")
    for (const control of [
      "Resume the factory",
      "Pause the factory",
      "Concurrency",
      "Dead effects",
    ])
      expect(html).not.toContain(control)
    // The factory's state is never even read for someone who may not see it.
    expect(snapshot).not.toHaveBeenCalled()
  })

  it("asks a signed-out visitor to sign in, and reads nothing", async () => {
    access.current = { kind: "signed_out" }
    expect(await render()).toContain("sign-in")
    expect(snapshot).not.toHaveBeenCalled()
  })

  it("explains that a deployment which does not act has nothing to operate", async () => {
    access.current = { kind: "unavailable", viewer: someone }
    expect(await render()).toContain("Operator controls run only on the production deployment.")
    expect(snapshot).not.toHaveBeenCalled()
  })
})
