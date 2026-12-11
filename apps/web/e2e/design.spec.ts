import { expect, test } from "@playwright/test"
import { expectNoAxeViolations, expectNoPageOverflow } from "./helpers"

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 780 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1280", width: 1280, height: 900 },
]

for (const viewport of VIEWPORTS) {
  test(`design catalog at ${viewport.name}: no axe violations, no page overflow`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto("/design")
    await expect(
      page.getByRole("heading", { level: 1, name: "Midnight Navy design system" }),
    ).toBeVisible()
    await expectNoPageOverflow(page)
    await expectNoAxeViolations(page)
    await page.screenshot({ path: info.outputPath(`design-${viewport.name}.png`), fullPage: true })
  })
}

test("pipeline nodes are buttons that filter and accept arrow keys", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/design")
  const builder = page.getByRole("button", { name: /^Builder \d/ })
  await expect(builder).toHaveAttribute("aria-pressed", "false")
  await builder.click()
  await expect(builder).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByText("filter: build")).toBeVisible()
  await builder.press("ArrowRight")
  await expect(page.getByRole("button", { name: /^Gate \d/ })).toBeFocused()
  await page.keyboard.press("ArrowLeft")
  await expect(builder).toBeFocused()
  await builder.click()
  await expect(page.getByText("filter: none")).toBeVisible()
})

test("pipeline switches to the vertical layout on small screens", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto("/design")
  const group = page.getByRole("group", { name: "Factory pipeline" })
  const intake = group.getByRole("button", { name: /^Intake \d/ })
  const spec = group.getByRole("button", { name: /^Spec writer \d/ })
  const [a, b] = [await intake.boundingBox(), await spec.boundingBox()]
  expect(a && b && b.y > a.y + a.height).toBe(true)
  expect(a && b && Math.abs(a.x - b.x) < 2).toBe(true)
})

test("reduced motion stops pulses and hides the ping", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/design")
  const pulse = page.locator(".animate-pulse-soft").first()
  const duration = await pulse.evaluate((el) => getComputedStyle(el).animationDuration)
  expect(Number.parseFloat(duration)).toBeLessThan(0.01)
  await expect(page.locator(".animate-ping").first()).toBeHidden()
})

test("full artifacts expand on demand and render sanitized markdown", async ({ page }) => {
  await page.goto("/design")
  const viewer = page.getByRole("article").filter({ hasText: "Intake decision" })
  await viewer.getByText("Full artifact").click()
  await expect(viewer.getByRole("heading", { name: "Scope" })).toBeVisible()
  expect(await viewer.locator("script").count()).toBe(0)
})
