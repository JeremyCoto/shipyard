import { type Locator, type Page } from "@playwright/test"
import { expect, expectNoAxeViolations, expectNoPageOverflow, test } from "./helpers"

// A visitor's tour: every sidebar entry, every pipeline stage and every card. Each step must
// answer within 200 ms (prefetched route: its skeleton or the page itself), log no console
// errors, pass axe and never scroll the document sideways.
// The 200 ms target is enforced on the local battery, where it was defined. GitHub-hosted runners
// render WebKit in software on shared vCPUs (Replay measured 231–243 ms there against 53–77 ms
// locally), so CI allows twice the budget: it still fails on any real regression of that size.
const BUDGET_MS = process.env.CI ? 400 : 200
// A shared runner sometimes stalls one frame for reasons unrelated to the app (the same build
// measured 34–51 ms per card locally and 404–462 ms on one CI pass). On CI, a step that starts
// from a fresh page and misses the budget is measured once more; a real regression misses both.
const REMEASURE = Boolean(process.env.CI)

interface Step {
  name: string
  ms: number
}

interface CspIssue {
  issue: {
    code: string
    details: { contentSecurityPolicyIssueDetails?: { violatedDirective?: string } }
  }
}

/**
 * Collects console errors and, in Chromium, the CSP violations DevTools reports only in its
 * Issues panel (a blocked `eval` probe never reaches the console, yet Lighthouse counts it).
 */
async function watchConsole(page: Page): Promise<string[]> {
  const errors: string[] = []
  if (page.context().browser()?.browserType().name() === "chromium") {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Audits.enable")
    cdp.on("Audits.issueAdded", ({ issue }: CspIssue) => {
      if (issue.code !== "ContentSecurityPolicyIssue") return
      const directive = issue.details.contentSecurityPolicyIssueDetails?.violatedDirective
      errors.push(`CSP issue: ${directive ?? "unknown directive"}`)
    })
  }
  page.on("console", (message) => {
    if (message.type() !== "error") return
    // Realtime points at a closed port in e2e on purpose; the badge reports it, nothing breaks.
    if (/WebSocket|127\.0\.0\.1:54399/.test(message.text())) return
    errors.push(message.text())
  })
  page.on("pageerror", (error) => errors.push(error.message))
  return errors
}

/** Waits until prefetching is idle, so each click measures what a visitor feels. */
async function idle(page: Page) {
  await page.waitForLoadState("networkidle")
}

interface NavProbe {
  __navMs?: Promise<number>
}

/**
 * Points at the target, as a visitor does before clicking (that intent is what prefetches the
 * page), then clicks and returns the ms from the click to the first frame that paints the
 * destination, measured in the page so Playwright's polling adds nothing.
 */
async function timedClick(page: Page, target: Locator, url: RegExp): Promise<number> {
  await target.scrollIntoViewIfNeeded()
  await target.hover()
  await idle(page)
  await page.evaluate((source) => {
    const pattern = new RegExp(source)
    const probe = window as NavProbe
    probe.__navMs = new Promise((resolve) => {
      addEventListener(
        "click",
        () => {
          const start = performance.now()
          const tick = () => {
            const painted = document.querySelector(
              'main h1, main [role="status"][aria-label^="Loading"]',
            )
            if (pattern.test(location.href) && painted) resolve(performance.now() - start)
            else requestAnimationFrame(tick)
          }
          tick()
        },
        { capture: true, once: true },
      )
    })
  }, url.source)
  await target.click()
  await expect(page).toHaveURL(url)
  return Math.round(await page.evaluate(() => (window as NavProbe).__navMs ?? Promise.resolve(-1)))
}

/** Opens `start`, then times the click on `locate()`; on CI, a slow step is measured twice. */
async function freshClick(
  page: Page,
  start: string,
  locate: () => Locator,
  url: RegExp,
): Promise<number> {
  const once = async () => {
    await page.goto(start)
    await idle(page)
    return timedClick(page, locate(), url)
  }
  const first = await once()
  return first > BUDGET_MS && REMEASURE ? Math.min(first, await once()) : first
}

async function checkStep(page: Page, steps: Step[], name: string, ms: number) {
  steps.push({ name, ms })
  await expect(page.locator("main h1").first()).toBeVisible()
  await expectNoPageOverflow(page)
  await expectNoAxeViolations(page)
}

function report(steps: Step[]) {
  test.info().annotations.push({
    type: "timings",
    description: steps.map((s) => `${s.name}: ${String(s.ms)} ms`).join(" · "),
  })
  expect(steps.filter((s) => s.ms > BUDGET_MS)).toEqual([])
}

test.describe("navigation tour", () => {
  // Each test walks up to eight pages, waiting for the network to settle and running axe on
  // every one; the per-step budget is BUDGET_MS, this is only the walk's total allowance.
  test.describe.configure({ mode: "serial", timeout: 90_000 })
  test.use({ viewport: { width: 1440, height: 900 } })

  test("every sidebar entry", async ({ page }) => {
    const errors = await watchConsole(page)
    const steps: Step[] = []
    await page.goto("/architecture")
    const sidebar = page.locator("#app-sidebar")
    const entries: [string, RegExp][] = [
      ["Overview", /\/$/],
      ["Board", /\/board$/],
      ["Replay", /\/replay$/],
      ["Architecture", /\/architecture$/],
      ["Usage guide", /\/docs\/usage$/],
      ["Decision records", /\/docs\/decisions$/],
    ]
    for (const [label, url] of entries) {
      await idle(page)
      const ms = await timedClick(
        page,
        sidebar.getByRole("link", { name: label, exact: true }),
        url,
      )
      await checkStep(page, steps, label, ms)
      await expect(sidebar.getByRole("link", { name: label, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      )
    }
    expect(errors).toEqual([])
    report(steps)
  })

  test("every pipeline stage opens the board on it", async ({ page }) => {
    const errors = await watchConsole(page)
    const steps: Step[] = []
    await page.goto("/board")
    const nodes = page.locator("[data-pipeline-node]").filter({ visible: true })
    await expect(nodes).toHaveCount(8)
    const count = await nodes.count()
    const labels = await nodes.evaluateAll((list) =>
      list.map((node) => (node as HTMLElement).innerText.split("\n")[0] ?? ""),
    )
    for (let i = 0; i < count; i++) {
      const label = labels[i] ?? String(i)
      const ms = await freshClick(page, "/board", () => nodes.nth(i), /\/board\?column=/)
      await checkStep(page, steps, label, ms)
      await expect(
        page.locator("[data-pipeline-node][aria-pressed=true]").filter({ visible: true }),
      ).toHaveCount(1)
    }
    expect(errors).toEqual([])
    report(steps)
  })

  test("every card opens its job", async ({ page }) => {
    const errors = await watchConsole(page)
    const steps: Step[] = []
    await page.goto("/board")
    const cards = page.locator("a[data-card-link]")
    // The board streams in behind its skeleton; read the links once every card is there.
    await expect(cards).toHaveCount(8)
    const hrefs = await cards.evaluateAll((links) => links.map((l) => l.getAttribute("href") ?? ""))
    expect(hrefs).toHaveLength(8)
    for (const href of hrefs) {
      const card = () => page.locator(`a[data-card-link][href="${href}"]`).filter({ visible: true })
      const ms = await freshClick(page, "/board", card, new RegExp(`${href}$`))
      await checkStep(page, steps, href, ms)
    }
    expect(errors).toEqual([])
    report(steps)
  })
})
