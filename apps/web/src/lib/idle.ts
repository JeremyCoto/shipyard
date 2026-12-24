/** How long a browser without idle callbacks waits before running idle work. */
const FALLBACK_DELAY_MS = 200

interface IdleWindow {
  requestIdleCallback?: (callback: () => void) => number
  cancelIdleCallback?: (handle: number) => void
  setTimeout: (callback: () => void, delay: number) => number
  clearTimeout: (handle: number) => void
}

/**
 * Runs `work` once the page is idle and returns a function that cancels it. Safari has no
 * `requestIdleCallback`, so there it waits a short moment instead.
 */
export function whenIdle(work: () => void, target: IdleWindow = window): () => void {
  const { requestIdleCallback, cancelIdleCallback } = target
  if (requestIdleCallback && cancelIdleCallback) {
    const handle = requestIdleCallback.call(target, work)
    return () => {
      cancelIdleCallback.call(target, handle)
    }
  }
  const handle = target.setTimeout(work, FALLBACK_DELAY_MS)
  return () => {
    target.clearTimeout(handle)
  }
}
