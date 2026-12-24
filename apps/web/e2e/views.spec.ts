import { expect, expectNoAxeViolations, expectNoPageOverflow, test } from "./helpers"

// Phase 6.E: every view's main action, done from the keyboard. Runs against the seed.
const MERGED_JOB = "903-persist-completed-pomodoros-per"
const ESCALATED_JOB = "907-sign-in-with-github"

test.describe("board keys and filters", () => {
  test("j and k walk the cards, Enter opens one", async ({ page }) => {
    await page.goto("/board")
    const cards = page.locator("[data-board] a[data-card-link]")
    await expect(cards.first()).toBeVisible()
    // The cards are painted before React listens for keys; the first j is sent until it lands.
    await expect(async () => {
      await page.keyboard.press("j")
      await expect(cards.nth(0)).toBeFocused({ timeout: 500 })
    }).toPass()
    await page.keyboard.press("j")
    await expect(cards.nth(1)).toBeFocused()
    await page.keyboard.press("k")
    await expect(cards.nth(0)).toBeFocused()
    const href = await cards.nth(0).getAttribute("href")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(new RegExp(`${href ?? "/jobs/"}$`))
  })

  test("/ jumps to search, Escape clears every filter", async ({ page }) => {
    await page.goto("/board")
    await page.getByRole("combobox", { name: "Risk" }).selectOption("high")
    await expect(page).toHaveURL(/risk=high/)
    await expect(page.getByRole("button", { name: "Clear the risk filter" })).toBeVisible()
    await page.locator("main").click({ position: { x: 4, y: 4 } })
    await page.keyboard.press("/")
    await expect(page.getByRole("searchbox", { name: "Search" })).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("searchbox", { name: "Search" })).not.toBeFocused()
    await page.keyboard.press("Escape")
    await expect(page).not.toHaveURL(/risk=/)
    await expectNoAxeViolations(page)
  })

  test("a chip clears only its own filter", async ({ page }) => {
    await page.goto("/board?risk=high&surface=security")
    await page.getByRole("button", { name: "Clear the risk filter" }).click()
    await expect(page).not.toHaveURL(/risk=/)
    await expect(page).toHaveURL(/surface=security/)
  })

  test("the samples switch says what it does and keeps its state in the URL", async ({ page }) => {
    await page.goto("/board?samples=1")
    const toggle = page.getByRole("switch", { name: "Show sample jobs" })
    await expect(toggle).toHaveAttribute("aria-checked", "true")
    await toggle.click()
    await expect(toggle).toHaveAttribute("aria-checked", "false")
    await expect(page).toHaveURL(/samples=0/)
  })

  test("pointing at a stage steps the other cards back", async ({ page }) => {
    await page.goto("/board")
    await page
      .getByRole("button", { name: /^Intake/ })
      .first()
      .hover()
    const dimmed = page.locator("[data-board] [data-column][data-dimmed]")
    await expect(dimmed.first()).toBeAttached()
    await expect(page.locator('[data-board] [data-column="intake"][data-dimmed]')).toHaveCount(0)
    await page.mouse.move(0, 0)
    await expect(dimmed).toHaveCount(0)
  })
})

test.describe("job tabs", () => {
  test("arrow keys move between tabs and the tab lives in the URL", async ({ page }) => {
    await page.goto(`/jobs/${ESCALATED_JOB}`)
    const tabs = page.getByRole("tablist", { name: "Job sections" })
    await tabs.getByRole("tab", { name: /Timeline/ }).focus()
    await page.keyboard.press("ArrowRight")
    await expect(tabs.getByRole("tab", { name: /Spec/ })).toHaveAttribute("aria-selected", "true")
    await expect(page).toHaveURL(/tab=spec/)
    await page.keyboard.press("End")
    await expect(tabs.getByRole("tab", { name: /Cost/ })).toHaveAttribute("aria-selected", "true")
    await expect(page).toHaveURL(/tab=cost/)
    await page.reload()
    await expect(tabs.getByRole("tab", { name: /Cost/ })).toHaveAttribute("aria-selected", "true")
    await expect(page.getByRole("tabpanel", { name: /Cost/ })).toBeVisible()
    await expectNoAxeViolations(page)
    await expectNoPageOverflow(page)
  })

  test("a person's question sits on top with what they can do", async ({ page }) => {
    await page.goto(`/jobs/${ESCALATED_JOB}`)
    const waiting = page.getByRole("region", { name: "Waiting on a person" })
    await expect(waiting).toContainText("httpOnly cookie session")
    await expect(waiting.getByText("Ask for changes")).toBeVisible()
  })

  test("the id copies with one click and says so", async ({ page }) => {
    // Records what the button writes, the same in every engine and with no clipboard permission.
    await page.addInitScript(() => {
      const copied: string[] = []
      Object.defineProperty(window, "__copied", { value: copied })
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: (text: string) => {
            copied.push(text)
            return Promise.resolve()
          },
        },
      })
    })
    await page.goto(`/jobs/${ESCALATED_JOB}`)
    await page.getByRole("button", { name: "Copy job ID" }).click()
    await expect(page.getByText("Copied", { exact: true })).toBeAttached()
    const copied = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)
    expect(copied).toEqual([ESCALATED_JOB])
  })

  test("events show an exact time on focus", async ({ page }) => {
    await page.goto(`/jobs/${MERGED_JOB}`)
    const time = page.locator("time[data-volatile]").first()
    await time.focus()
    await expect(page.getByRole("tooltip")).toContainText("UTC")
  })
})

test.describe("waiting inbox", () => {
  test("lists every job that waits, j/k move and Enter opens", async ({ page }) => {
    await page.goto("/waiting")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Waiting on a person")
    const items = page.locator("[data-inbox-item]")
    await expect(items).toHaveCount(2)
    await expect(items.first()).toHaveAttribute("aria-current", "true")
    await page.keyboard.press("j")
    await expect(page).toHaveURL(/job=907/)
    await expect(items.nth(1)).toHaveAttribute("aria-current", "true")
    await expect(page.getByRole("heading", { level: 2, name: /Sign in with GitHub/ })).toBeVisible()
    await page.keyboard.press("k")
    await expect(page).toHaveURL(/job=905/)
    await page.locator("main").click({ position: { x: 4, y: 4 } })
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/jobs\/905-/)
  })

  test("passes axe and never scrolls sideways", async ({ page }) => {
    await page.goto("/waiting")
    await expectNoAxeViolations(page)
    await expectNoPageOverflow(page)
  })
})

test.describe("overview metrics", () => {
  test("each count opens the list it counts", async ({ page }) => {
    await page.goto("/")
    const strip = page.locator('dl[aria-label="The line in numbers"]')
    await strip.getByRole("link", { name: /^Waiting on a person/ }).click()
    await expect(page).toHaveURL(/\/waiting/)
    await page.goBack()
    await strip.getByRole("link", { name: /^Merged/ }).click()
    await expect(page).toHaveURL(/\/board\?outcome=merged/)
  })
})

test.describe("replay controls", () => {
  test("Space plays, the arrows step and the step lives in the URL", async ({ page }) => {
    await page.goto(`/replay/${MERGED_JOB}`)
    const slider = page.getByRole("slider", { name: "Replay position" })
    await expect(
      page.getByRole("group", { name: "Playback speed" }).getByRole("button"),
    ).toHaveText(["1x", "2x", "4x"])
    await page.locator("main").click({ position: { x: 4, y: 4 } })
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await expect(slider).toHaveValue("2")
    await expect(page).toHaveURL(/step=3/)
    await page.keyboard.press("ArrowLeft")
    await expect(slider).toHaveValue("1")
    await page.keyboard.press(" ")
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible()
    await page.keyboard.press(" ")
    await expect(page.getByRole("button", { name: "Play" })).toBeVisible()
  })

  test("a shared step opens on that moment", async ({ page }) => {
    await page.goto(`/replay/${MERGED_JOB}?step=7`)
    await expect(page.getByRole("slider", { name: "Replay position" })).toHaveValue("6")
    await expect(page.getByText(/Step 7 of 13/)).toBeVisible()
    await expectNoAxeViolations(page)
  })
})

test.describe("architecture planes", () => {
  test("pointing at a plane names its part and steps the others back", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/architecture")
    await page.getByRole("button", { name: "Data plane" }).focus()
    await expect(page.getByText(/^Data plane · The record/)).toBeVisible()
    await expect(page.locator('[data-plane="github"][data-dim]')).toBeAttached()
    await expect(page.locator('[data-plane="data"][data-dim]')).toHaveCount(0)
    await page.keyboard.press("Tab")
    await expectNoAxeViolations(page)
  })
})

test.describe("command palette", () => {
  test("remembers what was opened and shows each action's keys", async ({ page }) => {
    await page.goto("/")
    await page.keyboard.press("ControlOrMeta+k")
    const dialog = page.getByRole("dialog")
    await dialog.getByRole("combobox").fill("905")
    await dialog.getByRole("option", { name: /Better stats/ }).click()
    await expect(page).toHaveURL(/\/jobs\/905-/)
    await page.keyboard.press("ControlOrMeta+k")
    await expect(dialog.getByRole("group", { name: "Recent" })).toContainText("Better stats")
    await dialog.getByRole("combobox").fill("sidebar")
    await expect(dialog.getByRole("option", { name: /Toggle the sidebar/ })).toContainText("⌘")
    await dialog.getByRole("combobox").fill("keybaord")
    await expect(dialog.getByRole("option", { name: /Add keyboard shortcuts/ })).toBeVisible()
  })

  test("the sidebar action does what ⌘B does", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/board")
    const sidebar = page.locator("aside").first()
    const wide = (await sidebar.boundingBox())?.width ?? 0
    await page.keyboard.press("ControlOrMeta+k")
    await page.getByRole("dialog").getByRole("combobox").fill("toggle the sidebar")
    await page.keyboard.press("Enter")
    await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBeLessThan(wide)
  })
})
