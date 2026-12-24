import { type Page } from "@playwright/test"
import { expect, test } from "./helpers"

// Visual baselines for every page, in both engines. Elapsed times and the connection badge
// change from run to run, so their text is pinned (its width would move what follows) and the
// boxes are masked; everything else must match pixel for pixel.
const PAGES = {
  overview: "/",
  board: "/board",
  job: "/jobs/907-sign-in-with-github",
  waiting: "/waiting",
  replay: "/replay/903-persist-completed-pomodoros-per",
  architecture: "/architecture",
  try: "/try",
  operator: "/operator",
  usage: "/docs/usage",
  decisions: "/docs/decisions",
  decision: "/docs/decisions/004-transactional-outbox",
  "not-found": "/does-not-exist",
} as const

// One width per device class: the smallest phone, a phone, a tablet, a laptop, a desktop and a
// 27" monitor. The layout spec checks the geometry at all eighteen widths without images.
const WIDTHS = [2560, 1920, 1440, 834, 390, 320] as const

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => {
    for (const element of document.querySelectorAll("[data-volatile]")) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.textContent?.trim()) node.textContent = "0m"
      }
    }
  })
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
    const dialog = page.getByRole("dialog", { name: "Command palette" })
    await expect(dialog).toBeVisible()
    // The jobs arrive from the search index; shoot once they are listed.
    await expect(dialog.getByRole("option", { name: /#908/ })).toBeVisible()
    await settle(page)
    await expect(page).toHaveScreenshot(`palette-${String(width)}.png`, {
      mask: [page.locator("[data-volatile]")],
      maxDiffPixelRatio: 0.001,
    })
  })
}

// The sticky top bar over scrolled content: nothing behind it may read through, and its
// hairline appears once the page moves under it.
for (const width of [1440, 390] as const) {
  test(`top bar over scrolled content at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/")
    await settle(page)
    const bar = page.locator("[data-topbar]")
    await expect(bar).not.toHaveAttribute("data-scrolled")
    await page.mouse.wheel(0, 480)
    await expect(bar).toHaveAttribute("data-scrolled", "")
    await expect
      .poll(() =>
        bar.evaluate((el) => {
          const s = getComputedStyle(el)
          return { border: s.borderBottomColor, alpha: s.backgroundColor }
        }),
      )
      .not.toMatchObject({ border: "rgba(0, 0, 0, 0)" })
    const alpha = await bar.evaluate((el) => {
      const match = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor)
      return Number(match?.[1]?.split(",")[3] ?? 1)
    })
    expect(alpha).toBeGreaterThanOrEqual(0.95)
    // Chromium reads only the unprefixed property; it must survive the CSS build.
    expect(await bar.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur(24px)")
    await settle(page)
    await expect(bar).toHaveScreenshot(`topbar-scrolled-${String(width)}.png`, {
      mask: [page.locator("[data-volatile]")],
      maxDiffPixelRatio: 0.001,
    })
  })
}
