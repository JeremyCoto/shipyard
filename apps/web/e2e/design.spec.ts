import { expect, expectNoAxeViolations, expectNoPageOverflow, test } from "./helpers"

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
      page.getByRole("heading", { level: 1, name: "Graphite design system" }),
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

test("pipeline becomes a compact two-column grid, in reading order, on small screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto("/design")
  const group = page.getByRole("group", { name: "Factory pipeline" })
  const box = (name: RegExp) => group.getByRole("button", { name }).boundingBox()
  const [intake, spec, build] = [
    await box(/^Intake \d/),
    await box(/^Spec writer \d/),
    await box(/^Builder \d/),
  ]
  // Intake and Spec writer share the first row; Builder starts the second, under Intake.
  expect(intake && spec && Math.abs(intake.y - spec.y) < 1 && spec.x > intake.x).toBe(true)
  expect(intake && build && build.y > intake.y + intake.height).toBe(true)
  expect(intake && build && Math.abs(intake.x - build.x) < 1).toBe(true)
  // Every node stays inside the screen.
  for (const node of await group.getByRole("button").filter({ visible: true }).all()) {
    const b = await node.boundingBox()
    expect(b && b.x >= 0 && b.x + b.width <= 360).toBe(true)
  }
})

test("reduced motion stops every pulse", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto("/design")
  const pulses = page.locator("[class*='animate-pulse-soft']")
  expect(await pulses.count()).toBeGreaterThan(0)
  const moving = await pulses.evaluateAll(
    (els) =>
      els.filter((el) => {
        const style = getComputedStyle(el)
        return style.animationName !== "none" && Number.parseFloat(style.animationDuration) >= 0.01
      }).length,
  )
  expect(moving).toBe(0)
})

test("full artifacts expand on demand and render sanitized markdown", async ({ page }) => {
  await page.goto("/design")
  const viewer = page.getByRole("article").filter({ hasText: "Intake decision" })
  await viewer.getByText("Full artifact").click()
  await expect(viewer.getByRole("heading", { name: "Scope" })).toBeVisible()
  expect(await viewer.locator("script").count()).toBe(0)
})
