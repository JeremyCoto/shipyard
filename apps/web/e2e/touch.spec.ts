import { expect, test } from "./helpers"

// On touch screens every control offers at least a 44 × 44 px target (Apple HIG; WCAG 2.5.5).
// Links inside running text are exempt, as WCAG allows.
const MIN = 44
const PAGES = [
  "/",
  "/board",
  "/jobs/907-sign-in-with-github",
  "/replay",
  "/architecture",
  "/docs/decisions",
]

for (const path of PAGES) {
  test(`touch targets on ${path}`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    const small = await page.evaluate((min) => {
      const selector =
        'button, select, input:not([type="checkbox"]), [role="button"], header a, nav a, footer a, a[data-card-link]'
      return [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => el.checkVisibility() && !el.closest(".sr-only"))
        .map((el) => {
          // A card's link stretches over the whole card, so the card is the target.
          const target = el.matches("a[data-card-link]") ? (el.closest("article") ?? el) : el
          const r = target.getBoundingClientRect()
          return {
            name: (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 40),
            w: Math.round(r.width),
            h: Math.round(r.height),
          }
        })
        .filter((t) => t.w < min || t.h < min)
    }, MIN)
    expect(small).toEqual([])
  })
}

test.describe("phone navigation", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto("/board")
  })

  test("the menu sits top right and its panel slides in from the right", async ({ page }) => {
    const menu = page.getByRole("button", { name: "Open navigation" })
    const box = await menu.boundingBox()
    expect(box?.y).toBeLessThan(12)
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeGreaterThan(375 - 24)
    await menu.click()
    const panel = page.getByRole("dialog", { name: "Navigation" })
    await expect(panel).toBeVisible()
    await expect
      .poll(async () => {
        const b = await panel.boundingBox()
        return Math.round((b?.x ?? 0) + (b?.width ?? 0))
      })
      .toBe(375)
    // Readable over the page even where the engine skips the blur.
    const alpha = await panel.evaluate((el) => {
      const match = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor)
      return Number(match?.[1]?.split(",")[3] ?? 1)
    })
    expect(alpha).toBeGreaterThanOrEqual(0.95)
  })

  test("focus stays inside the open menu and Escape closes it", async ({ page }) => {
    await page.getByRole("button", { name: "Open navigation" }).click()
    const panel = page.getByRole("dialog", { name: "Navigation" })
    await expect(panel).toBeVisible()
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab")
      expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true)
    }
    // A tooltip on the focused row is the top layer: Escape closes it first (WCAG 1.4.13),
    // then the menu. Let any tooltip finish opening so the order is deterministic.
    await page.waitForTimeout(500)
    if (await page.getByRole("tooltip").isVisible()) {
      await page.keyboard.press("Escape")
      await expect(page.getByRole("tooltip")).toBeHidden()
      await expect(panel).toBeVisible()
    }
    await page.keyboard.press("Escape")
    await expect(panel).toBeHidden()
    await expect(page.getByRole("button", { name: "Open navigation" })).toBeFocused()
  })

  test("a tap outside or a swipe to the right closes the menu", async ({ page }) => {
    const panel = page.getByRole("dialog", { name: "Navigation" })
    await page.getByRole("button", { name: "Open navigation" }).click()
    await expect(panel).toBeVisible()
    await page.mouse.click(20, 400)
    await expect(panel).toBeHidden()

    await page.getByRole("button", { name: "Open navigation" }).click()
    await expect(panel).toBeVisible()
    // A synthetic swipe: engines differ on building real Touch objects, so the event carries
    // plain points, which is all the handler reads.
    await panel.evaluate((el) => {
      const fire = (type: string, x: number) => {
        const event = new Event(type, { bubbles: true })
        const points = [{ clientX: x, clientY: 400 }]
        Object.defineProperty(event, "touches", { value: type === "touchstart" ? points : [] })
        Object.defineProperty(event, "changedTouches", { value: points })
        el.dispatchEvent(event)
      }
      fire("touchstart", 120)
      fire("touchend", 260)
    })
    await expect(panel).toBeHidden()
  })

  test("the first job is on the first screen; filters wait behind one button", async ({ page }) => {
    const card = await page.locator("article").first().boundingBox()
    expect((card?.y ?? 9999) + (card?.height ?? 0)).toBeLessThanOrEqual(812)
    await expect(page.getByRole("searchbox", { name: "Search" })).toBeVisible()
    const risk = page.getByRole("combobox", { name: "Risk" })
    await expect(risk).toBeHidden()

    const filters = page.getByRole("button", { name: /^Filters/ })
    await expect(filters).toHaveAttribute("aria-expanded", "false")
    await filters.click()
    await expect(filters).toHaveAttribute("aria-expanded", "true")
    await risk.selectOption("high")
    await page.getByRole("combobox", { name: "Surface" }).selectOption("security")
    await expect(page).toHaveURL(/surface=security/)
    await expect(page.getByRole("button", { name: /^Filters/ })).toContainText("2")
  })
})
