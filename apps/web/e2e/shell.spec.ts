import { expect, test } from "@playwright/test"
import { expectNoAxeViolations } from "./helpers"

test("home has landmarks and no accessibility violations", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("banner")).toBeVisible()
  await expect(page.getByRole("main")).toBeVisible()
  await expect(page.getByRole("contentinfo")).toBeVisible()
  await expectNoAxeViolations(page)
})

test("the first Tab reaches the skip link and it moves focus to main", async ({
  page,
  browserName,
}) => {
  await page.goto("/")
  // Safari only tabs to links with Option+Tab unless the user changes a setting.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab")
  const skip = page.getByRole("link", { name: "Skip to content" })
  await expect(skip).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.locator("#main")).toBeFocused()
})

test("the command palette opens with the shortcut and closes with Escape", async ({ page }) => {
  await page.goto("/")
  await page.locator("button[data-ready]").first().waitFor()
  await page.keyboard.press("ControlOrMeta+k")
  const dialog = page.getByRole("dialog", { name: "Command palette" })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("option", { name: /Overview/ })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
})

test.describe("app shell", () => {
  test("the sidebar collapses and stays collapsed after a reload", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto("/board")
    const sidebar = page.getByRole("complementary", { name: "Sidebar" })
    await expect(sidebar.getByRole("link", { name: "Board" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    await page.getByRole("button", { name: "Hide sidebar" }).click()
    await expect(page.getByRole("button", { name: "Show sidebar" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    await expect(sidebar).toHaveJSProperty("inert", true)
    await page.reload()
    // Rendered collapsed by the server: no flash of the open sidebar.
    await expect(page.getByRole("button", { name: "Show sidebar" })).toBeVisible()
    await page.getByRole("button", { name: "Show sidebar" }).click()
    await expect(sidebar.getByRole("link", { name: "Overview" })).toBeVisible()
  })

  test("the sidebar lists live counts per stage and opens the board on one", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto("/")
    const stages = page.getByRole("region", { name: "Pipeline" }).filter({ visible: true })
    const needsHuman = page
      .getByRole("complementary", { name: "Sidebar" })
      .getByRole("link", { name: /^Needs human 1 job$/ })
    await expect(stages.first()).toBeVisible()
    await needsHuman.click()
    await expect(page).toHaveURL(/\/board\?column=needs_human/)
    await expect(needsHuman).toHaveAttribute("aria-current", "page")
  })

  test("the breadcrumb follows the page", async ({ page }) => {
    await page.goto("/jobs/903-persist-completed-pomodoros-per")
    const trail = page.getByRole("navigation", { name: "Breadcrumb" })
    await expect(trail.getByRole("link", { name: "Board" })).toBeVisible()
    await expect(trail.locator("[aria-current=page]")).toHaveText(
      "903-persist-completed-pomodoros-per",
    )
  })

  test("on a phone the navigation is a drawer that closes after navigating", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto("/")
    await expect(page.getByRole("complementary", { name: "Sidebar" })).toBeHidden()
    await page.getByRole("button", { name: "Open navigation" }).click()
    const drawer = page.getByRole("dialog", { name: "Navigation" })
    await expect(drawer).toBeVisible()
    await expectNoAxeViolations(page)
    await drawer.getByRole("link", { name: "Architecture" }).click()
    await expect(page).toHaveURL(/\/architecture$/)
    await expect(drawer).toBeHidden()
    await page.getByRole("button", { name: "Open navigation" }).click()
    await page.getByRole("button", { name: "Close navigation" }).click()
    await expect(drawer).toBeHidden()
  })
})
