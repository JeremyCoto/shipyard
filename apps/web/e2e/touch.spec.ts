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
