import { type Page } from "@playwright/test"
import { expect, test } from "./helpers"

// Visual baselines for every page, in both engines. Elapsed times and the connection badge
// change from run to run, so they are masked; everything else must match pixel for pixel.
const PAGES = {
  overview: "/",
  board: "/board",
  job: "/jobs/907-sign-in-with-github",
  replay: "/replay/903-persist-completed-pomodoros-per",
  architecture: "/architecture",
  usage: "/docs/usage",
  decisions: "/docs/decisions",
  decision: "/docs/decisions/004-transactional-outbox",
  "not-found": "/does-not-exist",
} as const

const WIDTHS = [1440, 1024, 390] as const

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  )
}

for (const width of WIDTHS) {
  test.describe(`visual at ${String(width)}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    for (const [name, path] of Object.entries(PAGES)) {
      test(name, async ({ page }) => {
        await page.goto(path)
        await settle(page)
        await expect(page).toHaveScreenshot(`${name}-${String(width)}.png`, {
          fullPage: true,
          mask: [page.locator("[data-volatile]")],
          maxDiffPixelRatio: 0.001,
        })
      })
    }
  })
}

for (const width of WIDTHS) {
  test(`command palette at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/board")
    await settle(page)
    await page.keyboard.press("ControlOrMeta+k")
    await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible()
    await settle(page)
    await expect(page).toHaveScreenshot(`palette-${String(width)}.png`, {
      mask: [page.locator("[data-volatile]")],
      maxDiffPixelRatio: 0.001,
    })
  })
}
