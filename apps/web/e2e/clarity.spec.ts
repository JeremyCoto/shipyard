import type { Page } from "@playwright/test"
import { expect, expectNoAxeViolations, test } from "./helpers"

// What a first-time visitor needs to find and understand without anyone explaining it.

const ESCALATED_JOB = "/jobs/907-sign-in-with-github"

test.describe("search", () => {
  async function openPalette(page: Page) {
    await page.goto("/")
    await page.locator("button[data-ready]").first().waitFor()
    await page.keyboard.press("ControlOrMeta+k")
    const dialog = page.getByRole("dialog", { name: "Command palette" })
    await expect(dialog.getByRole("group", { name: "Jobs" })).toBeVisible()
    return dialog
  }

  test("the first row stays highlighted when the jobs arrive after the palette opens", async ({
    page,
  }) => {
    // Hold the search index back, so the pages are listed before the jobs arrive.
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route("**/api/search**", async (route) => {
      await held
      await route.continue()
    })
    await page.goto("/")
    await page.locator("button[data-ready]").first().waitFor()
    await page.keyboard.press("ControlOrMeta+k")
    const dialog = page.getByRole("dialog", { name: "Command palette" })
    await expect(dialog.getByRole("option").first()).toHaveAttribute("aria-selected", "true")
    release()
    const jobs = dialog.getByRole("group", { name: "Jobs" })
    await expect(jobs).toBeVisible()
    await expect(dialog.getByRole("option").first()).toHaveAttribute("aria-selected", "true")
    await expect(dialog.getByRole("option").first()).toContainText("#")
    // Moving the highlight by hand keeps it where the person put it.
    await page.keyboard.press("ArrowDown")
    await expect(dialog.getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true")
  })

  test("an issue number finds that job first and opens it", async ({ page }) => {
    const dialog = await openPalette(page)
    await dialog.getByRole("combobox").fill("905")
    const options = dialog.getByRole("option")
    await expect(options).toHaveCount(1)
    await expect(options.first()).toContainText("#905")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/jobs\/905-/)
  })

  test("a word matches titles, not random letters, and results are grouped", async ({ page }) => {
    const dialog = await openPalette(page)
    await dialog.getByRole("combobox").fill("stats")
    const jobs = dialog.getByRole("group", { name: "Jobs" }).getByRole("option")
    await expect(jobs).toHaveCount(2)
    await expect(jobs.filter({ hasText: "#904" })).toHaveCount(1)
    await expect(jobs.filter({ hasText: "#905" })).toHaveCount(1)
    await expect(dialog.getByRole("group", { name: "Stages" })).toHaveCount(0)
  })

  test("decision records and guide sections are searchable", async ({ page }) => {
    const dialog = await openPalette(page)
    await dialog.getByRole("combobox").fill("outbox")
    const docs = dialog.getByRole("group", { name: "Docs" })
    await expect(docs.getByRole("option", { name: /Transactional outbox/ })).toBeVisible()
    await dialog.getByRole("combobox").fill("zzqx")
    await expect(dialog.getByText("No matches for “zzqx”")).toBeVisible()
  })
})

test.describe("waiting on a person", () => {
  test("an escalated job opens with the reason, the question and the options", async ({ page }) => {
    await page.goto(ESCALATED_JOB)
    const panel = page.getByRole("region", { name: "Waiting on a person" })
    await expect(panel).toBeVisible()
    await expect(panel).toContainText("Needs a decision")
    await expect(panel).toContainText("Should the playground have sign-in at all")
    await expect(panel).toContainText("policy sends every authentication change to a person")
    for (const option of ["Approve", "Ask for changes", "Reject"]) {
      await expect(panel.getByText(option, { exact: true })).toBeVisible()
    }
    // The panel comes before the timeline.
    const panelBox = await panel.boundingBox()
    const timeline = await page.getByRole("tab", { name: "Timeline" }).boundingBox()
    expect(panelBox?.y ?? 0).toBeLessThan(timeline?.y ?? 0)
    await expectNoAxeViolations(page)
  })

  test("a job waiting on its author asks the author", async ({ page }) => {
    await page.goto("/jobs/905-better-stats")
    const panel = page.getByRole("region", { name: "Waiting on a person" })
    await expect(panel).toContainText("Needs info from the author")
  })

  test("the board card and the overview say what each waiting job asks", async ({ page }) => {
    await page.goto("/board")
    const card = page.locator('[data-column="needs_human"]').first()
    await expect(card).toContainText("Asks:")
    await page.goto("/")
    const waiting = page.getByRole("region", { name: "Waiting on a person" })
    await expect(waiting.getByText("Asks the author:")).toBeVisible()
  })
})

test.describe("job details agree with the timeline", () => {
  test("an opened pull request shows in Details", async ({ page }) => {
    await page.goto(ESCALATED_JOB)
    await expect(page.getByText("Draft pull request opened").first()).toBeVisible()
    await expect(page.locator("dd", { hasText: "#917" })).toHaveText(/#917\s*open/)
    await expect(page.getByText("Not opened yet")).toHaveCount(0)
  })

  test("the Run column is hidden when no run links to GitHub", async ({ page }) => {
    await page.goto(ESCALATED_JOB)
    const runs = page.getByRole("table", { name: "Agent runs" })
    await expect(runs.getByRole("columnheader", { name: "Run", exact: true })).toHaveCount(0)
  })
})

test.describe("guided tour", () => {
  test("never opens by itself, walks every stop and ends with Escape", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    const tour = page.getByRole("dialog")
    await expect(tour).toHaveCount(0)
    const start = page.getByRole("button", { name: /Take the tour/ })
    await start.click()
    const stops = [
      { title: "The line", url: /\/$/ },
      { title: "The numbers", url: /\/$/ },
      { title: "The board", url: /\/board/ },
      { title: "One job, end to end", url: /\/jobs\// },
      { title: "Replay", url: /\/replay/ },
      { title: "How it is built", url: /\/architecture/ },
    ]
    for (const [i, stop] of stops.entries()) {
      await expect(tour.getByRole("heading", { name: stop.title })).toBeVisible()
      await expect(tour).toContainText(`${String(i + 1)} of ${String(stops.length)}`)
      await expect(page).toHaveURL(stop.url)
      await expect(page.locator("[data-tour-active]")).toHaveCount(1)
      if (i === 0) await expectNoAxeViolations(page)
      if (i < stops.length - 1) await tour.getByRole("button", { name: "Next" }).click()
    }
    await page.keyboard.press("Escape")
    await expect(tour).toHaveCount(0)
    await expect(page.locator("[data-tour-active]")).toHaveCount(0)
  })

  test("is driven by the keyboard and can go back", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    await page.getByRole("button", { name: /Take the tour/ }).click()
    const tour = page.getByRole("dialog")
    // Focus lands on Next, so Enter advances.
    await expect(tour.getByRole("button", { name: "Next" })).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(tour.getByRole("heading", { name: "The numbers" })).toBeVisible()
    await tour.getByRole("button", { name: "Back" }).click()
    await expect(tour.getByRole("heading", { name: "The line" })).toBeVisible()
    await tour.getByRole("button", { name: "End the tour" }).click()
    await expect(tour).toHaveCount(0)
  })
})

test("on a phone the pipeline is compact and the first jobs are on the first screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/board")
  const firstCard = page.locator("a[data-card-link]").first()
  const box = await firstCard.boundingBox()
  expect(box?.y ?? Infinity).toBeLessThan(844)
})

test("the live badge starts as Connecting, never Reconnecting", async ({ page }) => {
  await page.goto("/board")
  // e2e points Realtime at a closed port: it never connects, so it must not claim a reconnect.
  await expect(page.getByText("Reconnecting").filter({ visible: true })).toHaveCount(0)
  await expect(page.getByText(/^(Connecting|Offline)$/).filter({ visible: true })).toHaveCount(1)
})

// Reads links from the served HTML instead of rendering each page: the same check, fast enough
// to stay well inside the test budget on a busy machine.
test("every internal link answers 200", async ({ request }) => {
  const seen = new Set<string>()
  const queue = ["/"]
  const broken: string[] = []
  while (queue.length > 0) {
    const path = queue.shift() ?? "/"
    if (seen.has(path)) continue
    seen.add(path)
    const response = await request.get(path)
    if (response.status() !== 200) {
      broken.push(`${path} → ${String(response.status())}`)
      continue
    }
    if (!(response.headers()["content-type"] ?? "").includes("text/html")) continue
    const html = await response.text()
    for (const [, href = ""] of html.matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)) {
      const clean = href.replaceAll("&amp;", "&").split("#")[0]?.split("?")[0] ?? ""
      if (clean !== "" && !seen.has(clean)) queue.push(clean)
    }
  }
  expect(broken).toEqual([])
  expect(seen.size).toBeGreaterThan(20)
})
