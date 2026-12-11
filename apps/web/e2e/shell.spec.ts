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
  await page.locator("button[data-ready]").waitFor()
  await page.keyboard.press("ControlOrMeta+k")
  const dialog = page.getByRole("dialog", { name: "Command palette" })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("option", { name: /Overview/ })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
})
