import { expect, expectNoAxeViolations, expectNoPageOverflow, test } from "./helpers"
import { ADR_INDEX } from "../src/content/adr-index.generated"

// Runs against the seed: 8 sample jobs, one per outcome, and no real jobs.
const MERGED_JOB = "903-persist-completed-pomodoros-per"

test.describe("overview", () => {
  test("shows the live line, honest metrics and recent jobs", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Issues in.")
    await expect(page.getByRole("region", { name: "The line" })).toBeVisible()
    const metrics = page.getByRole("region", { name: "Results from real jobs" })
    // Samples never count, so the metrics explain themselves and offer a replay instead.
    await expect(metrics.getByRole("heading", { name: "No real jobs yet" })).toBeVisible()
    await expect(
      metrics.getByRole("list", { name: "What the metrics will show" }).getByRole("listitem"),
    ).toHaveCount(5)
    await metrics.getByRole("link", { name: "Watch a replay" }).click()
    await expect(page).toHaveURL(/\/replay$/)
    await page.goBack()
    // Five rows, the same count as the waiting list beside it, so both end on one line.
    await expect(
      page.getByRole("region", { name: "Recent jobs" }).getByRole("article"),
    ).toHaveCount(5)
    await expectNoAxeViolations(page)
  })

  test("a stop on the line opens the board filtered on it", async ({ page }) => {
    await page.goto("/")
    await page
      .getByRole("region", { name: "The line" })
      .getByRole("link", { name: /^Review: 1 job/ })
      .filter({ visible: true })
      .click()
    await expect(page).toHaveURL(/\/board\?column=review/)
    await expect(page.getByRole("status").filter({ hasText: "Showing" })).toContainText(
      "Showing 1 of 8",
    )
  })

  test("the line's numbers match the board's columns", async ({ page }) => {
    await page.goto("/")
    const values = await page.locator("[data-metric-value]").allInnerTexts()
    const [inFlight, waiting, merged] = values.map(Number)
    // The line's own header counts the same jobs as the In flight metric, queued ones apart.
    const detail = await page.locator("[data-metric-detail]").first().innerText()
    const queued = Number(/^(\d+) queued$/.exec(detail)?.[1] ?? 0)
    const expected =
      (inFlight ?? 0) + queued === 0
        ? "At rest"
        : `${String(inFlight)} in flight${queued > 0 ? ` · ${String(queued)} queued` : ""}`
    // The header may lead with "Sample data ·"; the count after it is what must agree.
    await expect(page.locator("[data-line-status]")).toHaveText(new RegExp(`(^|· )${expected}$`))
    await page.goto("/board")
    const columns = page.getByRole("region", { name: "Board columns" })
    const count = async (name: string) =>
      columns
        .locator("section")
        .filter({ has: page.getByRole("heading", { name, exact: true }) })
        .getByRole("article")
        .count()
    // Needs info sits in Intake on the board but waits on a person, so it leaves "in flight".
    const needsInfo = await columns.getByRole("article").filter({ hasText: "Needs info" }).count()
    const active = ["Intake", "Spec", "Build", "Gate", "Review", "Approve"]
    let total = 0
    for (const name of active) total += await count(name)
    expect(inFlight).toBe(total - needsInfo)
    expect(waiting).toBe((await count("Needs human")) + needsInfo)
    const done = columns
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Done", exact: true }) })
    expect(merged).toBe(await done.getByRole("article").filter({ hasText: "Merged" }).count())
  })
})

test.describe("board", () => {
  test("lists every job in its column", async ({ page }) => {
    await page.goto("/board")
    await expect(
      page.getByRole("status").filter({ hasText: "Showing 8 of 8 jobs, samples included" }),
    ).toBeVisible()
    const done = page.getByRole("region", { name: /^Done/ })
    await expect(done.getByRole("article")).toHaveCount(5)
    await expect(
      page.getByRole("region", { name: /^Needs human/ }).getByRole("article"),
    ).toHaveCount(1)
    await expectNoAxeViolations(page)
  })

  test("filters live in the URL and can be cleared", async ({ page }) => {
    await page.goto("/board")
    const filters = page.getByRole("search", { name: "Filter jobs" })
    await filters.getByRole("combobox", { name: "Risk" }).selectOption("high")
    await expect(page).toHaveURL(/risk=high/)
    await expect(page.getByRole("status").filter({ hasText: /Showing 2 of 8/ })).toBeVisible()
    await filters.getByRole("searchbox", { name: "Search" }).fill("github")
    await expect(page).toHaveURL(/q=github/)
    await expect(page.getByRole("status").filter({ hasText: /Showing 1 of 8/ })).toBeVisible()
    await page.getByRole("button", { name: "Clear filters" }).click()
    await expect(page.getByRole("status").filter({ hasText: /Showing 8 of 8/ })).toBeVisible()
  })

  test("explains when nothing matches", async ({ page }) => {
    await page.goto("/board?q=nothing-matches-this")
    await expect(page.getByRole("heading", { name: "No jobs match these filters" })).toBeVisible()
  })

  test("scrolls columns inside their own region on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto("/board")
    await expectNoPageOverflow(page)
    await expectNoAxeViolations(page)
  })
})

test.describe("job page", () => {
  test("shows artifacts by round, the timeline and the cost of every run", async ({ page }) => {
    await page.goto(`/jobs/${MERGED_JOB}`)
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Persist completed pomodoros per day",
    )
    const tabs = page.getByRole("tablist", { name: "Job sections" })
    // Two gate runs, one per round, each open in full with its header as a table.
    await tabs.getByRole("tab", { name: /Gate/ }).click()
    const gate = page.getByRole("tabpanel", { name: /Gate/ })
    await expect(gate.getByRole("heading", { name: "Round 2" })).toBeVisible()
    await expect(gate.getByRole("heading", { name: "Gate checks" })).toHaveCount(2)
    await expect(gate.getByRole("term").filter({ hasText: "GATE" }).first()).toBeVisible()
    await tabs.getByRole("tab", { name: /Cost/ }).click()
    const runs = page.getByRole("region", { name: "Agent runs" })
    await expect(runs.getByRole("row")).toHaveCount(11)
    await expect(runs.getByRole("row", { name: /Total/ })).toContainText("$1.15")
    await tabs.getByRole("tab", { name: /Spec/ }).click()
    await expect(
      page
        .getByRole("tabpanel", { name: /Spec/ })
        .getByRole("definition")
        .filter({ hasText: "ACCEPT" })
        .first(),
    ).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test("answers 404 for an unknown job", async ({ page }) => {
    const response = await page.goto("/jobs/does-not-exist")
    expect(response?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: "Nothing at this address" })).toBeVisible()
  })
})

test.describe("replay", () => {
  test("plays a recorded job to the end", async ({ page }) => {
    await page.goto(`/replay/${MERGED_JOB}`)
    const position = page.getByRole("slider", { name: "Replay position" })
    await expect(position).toHaveValue("0")
    await page.getByRole("button", { name: "4x" }).click()
    await page.getByRole("button", { name: "Play" }).click()
    await expect(page.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/Step 13 of 13/)).toBeVisible()
    await expect(page.getByRole("heading", { name: /Artifacts so far/ })).toContainText("(9)")
    await expectNoAxeViolations(page)
  })

  test("the slider jumps to any step", async ({ page }) => {
    await page.goto(`/replay/${MERGED_JOB}`)
    await page.getByRole("slider", { name: "Replay position" }).fill("6")
    await expect(page.getByText(/Step 7 of 13 · Gate → Build/)).toBeVisible()
  })
})

test.describe("polish", () => {
  for (const width of [390, 320]) {
    test(`recent job rows keep their height as the clock ticks at ${String(width)}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto("/")
      const rows = page.getByRole("region", { name: "Recent jobs" }).locator("article")
      await expect(rows.first()).toBeVisible()
      const heights = (text: string) =>
        rows.evaluateAll((els, value) => {
          for (const el of els) {
            const time = el.querySelector<HTMLElement>("[data-volatile]")
            if (time?.lastChild) time.lastChild.textContent = value
          }
          return els.map((el) => Math.round(el.getBoundingClientRect().height))
        }, text)
      expect(await heights("1m")).toEqual(await heights("12d 23h"))
    })
  }
  test("the line sits beside the statement, the strip under both", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    const line = page.getByRole("region", { name: "The line" })
    // One job in flight: a dot on Review that opens its job, and its tooltip text as the name.
    const dot = line.locator("[data-line-dot]")
    await expect(dot).toHaveCount(1)
    await expect(dot).toHaveAttribute("data-node", "review")
    await expect(dot.getByRole("link")).toHaveAccessibleName(
      /^#908 Add keyboard shortcuts · Review · /,
    )
    await expect(line.getByText("Last move")).toBeVisible()
    await expect(line.getByRole("link", { name: /#908/ }).last()).toHaveAttribute(
      "href",
      /\/jobs\/908-/,
    )
    await expect(page.locator("[data-metric-value]")).toHaveText(["1", "2", "4", "$0.00 of $5"])
    // Figures at 22px, weight 500: quiet numbers, never display type, colored or not.
    for (const value of await page.locator("[data-metric-value]").all()) {
      await expect(value).toHaveCSS("font-size", "22px")
      await expect(value).toHaveCSS("font-weight", "500")
    }
    // The two kinds of waiting add up to the number, so it explains itself.
    await expect(page.getByText("1 decision · 1 missing info")).toBeVisible()
    // Hero, line and strip share one grid: the strip starts where the statement starts.
    const strip = await page.locator("[data-tour=glance]").boundingBox()
    const h1 = await page.getByRole("heading", { level: 1 }).boundingBox()
    expect(Math.abs((strip?.x ?? 0) - (h1?.x ?? 0))).toBeLessThan(1)
    // The buttons sit under the text, not floating at the far edge.
    const statement = await page.getByRole("heading", { level: 1 }).boundingBox()
    const replay = await page.getByRole("link", { name: "Watch a replay" }).first().boundingBox()
    expect(Math.abs((replay?.x ?? 0) - (statement?.x ?? 0))).toBeLessThan(1)
  })

  test("the line names each job once and ends level with the statement", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/")
    const line = page.getByRole("region", { name: "The line" })
    // #908 is the last move, so neither list under the stops repeats it.
    await expect(line.getByText("Last move")).toBeVisible()
    for (const list of await line.locator("ul[aria-label]").all()) {
      await expect(list.getByRole("link", { name: /#908/ })).toHaveCount(0)
    }
    // The earlier results fill the room the statement leaves: both columns end on one line.
    const ends = await page.evaluate(() => {
      const bottom = (root: Element) =>
        Math.max(
          ...[...root.querySelectorAll("*")]
            .map((el) => el.getBoundingClientRect())
            .filter((box) => box.height > 0)
            .map((box) => box.bottom),
        )
      const statement = document.querySelector("h1")?.parentElement
      const lineBox = document.querySelector('section[aria-labelledby="line-title"]')
      return statement && lineBox ? [bottom(statement), bottom(lineBox)] : [0, 1000]
    })
    expect(Math.abs((ends[0] ?? 0) - (ends[1] ?? 0))).toBeLessThan(1)
  })

  test("side by side, the two lists keep the same rows", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.goto("/")
    const tops = (name: string) =>
      page
        .getByRole("region", { name })
        .locator("li")
        .evaluateAll((items) =>
          items
            .map((item) => item.getBoundingClientRect())
            .filter((box) => box.height > 0)
            .map((box) => Math.round(box.top)),
        )
    // Two jobs are waiting, so its spare rows say how a person answers, row for row.
    const answers = page.getByRole("list", { name: "How a person answers" })
    await expect(answers.getByRole("listitem")).toHaveCount(3)
    expect(await tops("Waiting on a person")).toEqual(await tops("Recent jobs"))
  })

  test("the repository fits one line, with its full name on hover", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/jobs/${MERGED_JOB}`)
    const repo = page.getByRole("link", { name: /JeremyCoto\/shipyard-playground/ })
    await expect(repo).toHaveAttribute("href", "https://github.com/JeremyCoto/shipyard-playground")
    expect((await repo.boundingBox())?.height).toBeLessThanOrEqual(24)
    await repo.hover()
    await expect(page.getByRole("tooltip")).toHaveText("JeremyCoto/shipyard-playground")
  })

  test("the replay shows the whole timeline up front and lights it as it plays", async ({
    page,
  }) => {
    await page.goto(`/replay/${MERGED_JOB}`)
    const timeline = page.getByRole("region", { name: "Timeline" }).getByRole("listitem")
    await expect(timeline).toHaveCount(13)
    await expect(timeline.filter({ hasText: "Still to come" })).toHaveCount(12)
    await expect(page.getByText(/^Still to come:/).first()).toBeAttached()
    await page.getByRole("slider", { name: "Replay position" }).fill("6")
    await expect(timeline.filter({ hasText: "Still to come" })).toHaveCount(6)
    await expectNoAxeViolations(page)
  })
})

test.describe("architecture", () => {
  test("draws a connector for every link and lights the active node's", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/architecture")
    await expect(page.locator("[data-edge]")).toHaveCount(8)
    await page.getByRole("button", { name: /^Outbox/ }).hover()
    await expect(page.locator("#architecture-detail")).toContainText("idempotency")
    await expect(page.locator("[data-edge][data-on]")).toHaveCount(2)
    await expect(page.getByRole("button", { name: /^Scroll the system diagram/ })).toHaveCount(0)
    await expectNoPageOverflow(page)
  })

  test("stacks on a phone and lists the connections instead", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/architecture")
    await expect(page.getByRole("list", { name: "Connections" }).getByRole("listitem")).toHaveCount(
      8,
    )
    await expect(page.locator("[data-edge]")).toHaveCount(0)
    await expectNoPageOverflow(page)
  })

  test("explains each box and walks through a stage", async ({ page }) => {
    await page.goto("/architecture")
    await page.getByRole("button", { name: /transition_job\(\)/ }).click()
    await expect(page.locator("#architecture-detail")).toContainText("allowed_transitions")
    await page.getByRole("button", { name: "Next" }).click()
    await expect(page.getByText("Step 2 of 7")).toBeVisible()
    await expect(
      page.getByRole("region", { name: "Decisions" }).getByRole("link", { name: /^ADR-\d{3}/ }),
    ).toHaveCount(ADR_INDEX.length)
    await expectNoAxeViolations(page)
  })
})

test("pages render with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  for (const path of [
    "/",
    "/board",
    `/jobs/${MERGED_JOB}`,
    `/replay/${MERGED_JOB}`,
    "/architecture",
  ]) {
    const response = await page.goto(path)
    expect(response?.status(), path).toBe(200)
    await expectNoPageOverflow(page)
  }
})

test.describe("layout", () => {
  test("pipeline nodes never spill out of their cards; the line scrolls instead", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto("/board")
    const group = page.getByRole("group", { name: "Factory pipeline" })
    await expect(group.getByRole("button", { name: /^Needs human/ }).first()).toBeVisible()
    const result = await group.evaluate((root) => {
      const nodes = [...root.querySelectorAll<HTMLElement>("button[aria-describedby]")].filter(
        (n) => n.offsetParent !== null,
      )
      const spills = nodes.filter((node) => {
        const box = node.getBoundingClientRect()
        return [...node.querySelectorAll("span:not(.sr-only)")].some((child) => {
          const r = child.getBoundingClientRect()
          return r.width > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5)
        })
      })
      return { nodes: nodes.length, spills: spills.length }
    })
    expect(result.nodes).toBe(8)
    expect(result.spills).toBe(0)
  })

  test("the pipeline fits at 1440 with no arrows, and arrows never cover a stage", async ({
    page,
  }) => {
    // The board's own pipeline band, not the stage list in the sidebar.
    const pipeline = page.locator('section[aria-labelledby="pipeline"]')
    const arrows = pipeline.getByRole("button", { name: /^Scroll the pipeline/ })
    // Every button in the section that is not a stage must stay clear of every stage.
    const overlaps = () =>
      pipeline.evaluate((section) => {
        // The vertical and horizontal lines are both in the DOM; only one is laid out.
        const stages = [
          ...section.querySelectorAll<HTMLElement>("button[aria-describedby]"),
        ].filter((s) => s.getBoundingClientRect().width > 0)
        const others = [...section.querySelectorAll<HTMLElement>("button")].filter(
          (b) => !stages.includes(b) && b.getBoundingClientRect().width > 0,
        )
        return others.filter((b) => {
          const r = b.getBoundingClientRect()
          return stages.some((s) => {
            const t = s.getBoundingClientRect()
            return r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top
          })
        }).length
      })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/board")
    await expect(pipeline.locator("button[aria-describedby]:visible")).toHaveCount(8)
    await expect(arrows).toHaveCount(0)

    await page.setViewportSize({ width: 1024, height: 900 })
    await expect(arrows).toHaveCount(2)
    expect(await overlaps()).toBe(0)
    await expectNoPageOverflow(page)
  })

  test("board columns scroll sideways with the arrow buttons", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 })
    await page.goto("/board")
    const columns = page.getByRole("region", { name: "Board columns" })
    const left = page.getByRole("button", { name: "Scroll columns left" })
    const right = page.getByRole("button", { name: "Scroll columns right" })
    await expect(left).toBeDisabled()
    await expect(right).toBeEnabled()
    await right.click()
    await expect.poll(() => columns.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
    await expect(left).toBeEnabled()
    await expectNoPageOverflow(page)
  })
})

test("the sitemap lists every public page and robots points to it", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text()
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => new URL(m[1] ?? "").pathname,
  )
  for (const path of ["/", "/board", "/architecture", "/docs/usage", "/docs/decisions"]) {
    expect(urls).toContain(path)
  }
  expect(urls.filter((u) => u.startsWith("/docs/decisions/"))).toHaveLength(ADR_INDEX.length)
  expect(urls.filter((u) => u.startsWith("/jobs/"))).toHaveLength(8)
  expect(urls.filter((u) => u.startsWith("/replay/"))).toHaveLength(8)
  // A URL whose page names another canonical does not belong in a sitemap.
  expect(urls).not.toContain("/replay")
  for (const path of urls) {
    expect((await request.get(path)).status(), path).toBe(200)
  }
  const robots = await (await request.get("/robots.txt")).text()
  expect(robots).toMatch(/Sitemap: .+\/sitemap\.xml/)
})

test("the overview carries a schema.org identity for the site", async ({ page }) => {
  await page.goto("/")
  const raw = await page.locator('script[type="application/ld+json"]').textContent()
  const data = JSON.parse(raw ?? "{}") as { "@context"?: string; "@graph"?: { "@type": string }[] }
  expect(data["@context"]).toBe("https://schema.org")
  expect(data["@graph"]?.map((n) => n["@type"])).toEqual(["WebSite", "SoftwareApplication"])
})
