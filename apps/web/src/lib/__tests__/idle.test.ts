import { afterEach, describe, expect, it, vi } from "vitest"
import { whenIdle } from "../idle"

afterEach(() => {
  vi.useRealTimers()
})

describe("whenIdle", () => {
  it("uses requestIdleCallback where the browser has it, and cancels through it", () => {
    const requestIdleCallback = vi.fn((cb: () => void) => {
      cb()
      return 7
    })
    const cancelIdleCallback = vi.fn()
    const work = vi.fn()
    const cancel = whenIdle(work, {
      requestIdleCallback,
      cancelIdleCallback,
      setTimeout: vi.fn(),
      clearTimeout: vi.fn(),
    })
    expect(work).toHaveBeenCalledOnce()
    cancel()
    expect(cancelIdleCallback).toHaveBeenCalledWith(7)
  })

  it("falls back to a short timeout in browsers without it, such as Safari", () => {
    vi.useFakeTimers()
    const work = vi.fn()
    const target = {
      setTimeout: (cb: () => void, ms: number) => Number(setTimeout(cb, ms)),
      clearTimeout: (h: number) => {
        clearTimeout(h)
      },
    }
    whenIdle(work, target)
    expect(work).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(work).toHaveBeenCalledOnce()
  })

  it("cancels the fallback before it runs", () => {
    vi.useFakeTimers()
    const work = vi.fn()
    const cancel = whenIdle(work, {
      setTimeout: (cb: () => void, ms: number) => Number(setTimeout(cb, ms)),
      clearTimeout: (h: number) => {
        clearTimeout(h)
      },
    })
    cancel()
    vi.advanceTimersByTime(1000)
    expect(work).not.toHaveBeenCalled()
  })
})
