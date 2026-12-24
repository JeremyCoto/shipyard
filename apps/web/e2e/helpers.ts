import AxeBuilder from "@axe-core/playwright"
import { test as base, expect, type Page } from "@playwright/test"

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

async function settle(page: Page) {
  // Contrast is judged on the settled page, not mid fade-in. Endless pulses are ignored.
  await page.waitForFunction(
    () =>
      document.querySelector('[aria-busy="true"]') === null &&
      document
        .getAnimations()
        .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  )
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
}

async function violations(page: Page): Promise<string[]> {
  const { violations: found } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  return found.flatMap((v) =>
    v.nodes.map(
      (n) => `${v.id}: ${n.target.join(" ")} — ${n.html.slice(0, 120)} — ${n.failureSummary ?? ""}`,
    ),
  )
}

export async function expectNoAxeViolations(page: Page) {
  await settle(page)
  const first = await violations(page)
  if (first.length === 0) return
  // A transition can still be painting the previous route; a real problem survives a second look.
  await page.waitForTimeout(500)
  await settle(page)
  const second = new Set(await violations(page))
  expect(first.filter((v) => second.has(v))).toEqual([])
}

/** The document itself must never scroll sideways; wide content scrolls inside its own container. */
export async function expectNoPageOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

/**
 * Pages stream in behind their loading skeletons, and React may reveal the streamed content a
 * moment after the stream ends. `goto` waits until the network is quiet, no skeleton is left
 * (each one is a "Loading…" status) and the web fonts are in, so tests measure the page a
 * visitor ends up with, never a half-swapped one.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page)
    page.goto = async (url, options) => {
      const response = await goto(url, options)
      await page.waitForLoadState("networkidle")
      // The design catalog shows skeletons as specimens; they never resolve.
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[role="status"][aria-label^="Loading"]')].every(
          (el) => el.closest("[data-specimen]") !== null,
        ),
      )
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      return response
    }
    await provide(page)
  },
})

export { expect }
