import { beforeEach, describe, expect, it, vi } from "vitest"
import type { OperatorAccess } from "@/server/operator/access"
import type * as OperatorService from "@/server/operator/service"

const access = vi.hoisted(() => {
  const holder: { current: OperatorAccess } = { current: { kind: "signed_out" } }
  return holder
})
const service = vi.hoisted(() => ({
  applySettings: vi.fn(),
  retryDeadEffect: vi.fn(),
}))

vi.mock("@/server/operator/access", () => ({
  operatorAccess: () => Promise.resolve(access.current),
}))
vi.mock("@/server/control-plane/runtime", () => ({ operatorDeps: () => ({}) }))
vi.mock("@/server/logger", () => ({ logger: { info: vi.fn(), error: vi.fn() } }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/server/operator/service", async (original) => ({
  ...(await original<typeof OperatorService>()),
  ...service,
}))

const { retryDead, updateSetting } = await import("../actions")

const viewer = { userId: "u", githubId: 1, login: "someone", avatarUrl: null }
const IDLE = { status: "idle", message: "" } as const

function form(entries: Record<string, string>) {
  const data = new FormData()
  for (const [k, v] of Object.entries(entries)) data.set(k, v)
  return data
}

beforeEach(() => {
  service.applySettings.mockReset().mockResolvedValue({ admitted: 0 })
  service.retryDeadEffect.mockReset().mockResolvedValue({})
})

describe("operator actions", () => {
  it.each<OperatorAccess>([
    { kind: "signed_out" },
    { kind: "denied", viewer },
    { kind: "unavailable", viewer },
  ])("refuse $kind callers before touching anything", async (who) => {
    access.current = who
    const paused = await updateSetting(IDLE, form({ field: "paused", value: "true" }))
    const retried = await retryDead(IDLE, form({ id: "8c1f2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b" }))

    expect(paused).toEqual({ status: "error", message: "Only the operator can do this." })
    expect(retried.status).toBe("error")
    expect(service.applySettings).not.toHaveBeenCalled()
    expect(service.retryDeadEffect).not.toHaveBeenCalled()
  })

  it("lets the operator change a setting, and validates the value first", async () => {
    access.current = { kind: "operator", viewer: { ...viewer, login: "JeremyCoto" } }
    expect(await updateSetting(IDLE, form({ field: "concurrency", value: "99" }))).toMatchObject({
      status: "error",
      message: "That value is out of range.",
    })
    expect(service.applySettings).not.toHaveBeenCalled()

    const saved = await updateSetting(IDLE, form({ field: "paused", value: "true" }))
    expect(saved.status).toBe("saved")
    expect(service.applySettings).toHaveBeenCalledWith(
      {},
      { field: "paused", value: true },
      "JeremyCoto",
    )
  })

  it("reports a failed save instead of throwing", async () => {
    access.current = { kind: "operator", viewer }
    service.applySettings.mockRejectedValue(new Error("db down"))
    expect(await updateSetting(IDLE, form({ field: "paused", value: "false" }))).toMatchObject({
      status: "error",
    })
    service.retryDeadEffect.mockRejectedValue(new Error("gone"))
    expect(
      (await retryDead(IDLE, form({ id: "8c1f2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b" }))).status,
    ).toBe("error")
    expect((await retryDead(IDLE, form({ id: "nope" }))).message).toBe(
      "That value is out of range.",
    )
  })
})
