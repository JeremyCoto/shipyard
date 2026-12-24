import type { Page } from "@playwright/test"
import { expect, test } from "./helpers"

// Phase 8.D: every view fills the screen it is given, from a 320px phone to a 2560px monitor.
// Each width is checked on the same page by resizing it, the way a window is dragged.
const WIDTHS = [
  320, 360, 375, 390, 414, 430, 768, 820, 834, 1024, 1180, 1280, 1366, 1440, 1536, 1728, 1920, 2560,
]
const VIEWS = [
  { name: "overview", path: "/" },
  { name: "board", path: "/board" },
  { name: "waiting", path: "/waiting" },
  { name: "job", path: "/jobs/907-sign-in-with-github" },
  { name: "replay", path: "/replay/903-persist-completed-pomodoros-per" },
  { name: "architecture", path: "/architecture" },
  { name: "try", path: "/try" },
  { name: "operator", path: "/operator" },
  { name: "usage guide", path: "/docs/usage" },
  { name: "decision records", path: "/docs/decisions" },
] as const

/** Sibling columns in one row may differ by this much in how tall their content runs. */
const COLUMN_SLACK_PX = 48
/** The widest a board card may be on a tablet or larger. */
const CARD_MAX_PX = 400
/** How far a measured edge may sit from where the layout puts it. */
const EDGE_SLACK_PX = 2

/**
 * Everything wrong with the layout at the current width, as readable lines. It checks four
 * rules: nothing scrolls the page sideways; the content reaches both edges of its area, with
 * the page gutter as its only margin; no section paints a box of its own (cards, the hairline
 * grid and the dotted diagram canvas are the documented exceptions); and columns side by side
 * end together, unless one of them is a sticky rail or a board column.
 */
function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ columnSlack, edgeSlack }) => {
      const problems: string[] = []
      const root = document.documentElement
      const px = (n: number) => `${String(Math.round(n))}px`

      if (root.scrollWidth > root.clientWidth) {
        problems.push(`page scrolls sideways: ${px(root.scrollWidth)} > ${px(root.clientWidth)}`)
      }

      const main = document.querySelector("main")
      if (!main) return ["no <main>"]
      const area = main.getBoundingClientRect()
      if (Math.abs(area.right - root.clientWidth) > edgeSlack) {
        problems.push(`main stops at ${px(area.right)}, not at the window edge`)
      }
      const probe = document.createElement("div")
      probe.style.width = "var(--gutter)"
      main.append(probe)
      const gutter = probe.getBoundingClientRect().width
      probe.remove()

      // Every band of the page spans the whole content area: no fixed max-width box.
      const page = main.firstElementChild
      if (page) {
        const box = page.getBoundingClientRect()
        if (Math.abs(box.width - area.width) > edgeSlack) {
          problems.push(`page body is ${px(box.width)} wide in a ${px(area.width)} area`)
        }
      }

      // The heading starts on the gutter line of its column.
      const h1 = main.querySelector("h1")
      const header = h1?.closest("header")
      if (h1 && header) {
        const inset = h1.getBoundingClientRect().left - header.getBoundingClientRect().left
        if (Math.abs(inset - gutter) > edgeSlack) {
          problems.push(`heading inset ${px(inset)}, gutter is ${px(gutter)}`)
        }
      }

      // No section-sized block paints its own background.
      // The page token itself, resolved: a sticky bar painted with it is the page, not a box.
      const swatch = document.createElement("div")
      swatch.style.backgroundColor = "var(--bg)"
      main.append(swatch)
      const pageBg = getComputedStyle(swatch).backgroundColor
      swatch.remove()
      for (const el of main.querySelectorAll<HTMLElement>("*")) {
        const r = el.getBoundingClientRect()
        if (r.width < 240 || r.height < 120) continue
        if (el.closest(".hairline-grid, .canvas-dots, [data-radix-popper-content-wrapper]"))
          continue
        const style = getComputedStyle(el)
        if (parseFloat(style.borderTopLeftRadius) >= 10) continue // a card: an object, not a section
        const painted =
          (style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== pageBg) ||
          style.backgroundImage !== "none"
        if (painted) {
          problems.push(
            `boxed section: <${el.tagName.toLowerCase()} class="${el.className.slice(0, 60)}"> ` +
              `${style.backgroundColor} ${style.backgroundImage.slice(0, 40)}`,
          )
        }
      }

      // Columns side by side end together.
      const contentBottom = (el: Element) => {
        let bottom = el.getBoundingClientRect().top
        for (const child of el.querySelectorAll("*")) {
          const r = child.getBoundingClientRect()
          if (r.width > 0 && r.height > 0 && getComputedStyle(child).visibility !== "hidden") {
            bottom = Math.max(bottom, r.bottom)
          }
        }
        return bottom
      }
      const exempt = (el: Element) =>
        el.closest("[data-board]") !== null ||
        [el, ...el.querySelectorAll("*")].some((x) => getComputedStyle(x).position === "sticky")
      for (const grid of main.querySelectorAll<HTMLElement>("*")) {
        if (getComputedStyle(grid).display !== "grid") continue
        if (grid.getBoundingClientRect().width < area.width * 0.3) continue
        const cells = [...grid.children].filter((c) => c.getBoundingClientRect().height > 0)
        const firstTop = cells[0]?.getBoundingClientRect().top
        const row = cells.filter(
          (c) => Math.abs(c.getBoundingClientRect().top - (firstTop ?? 0)) <= edgeSlack,
        )
        if (row.length < 2 || row.some(exempt)) continue
        const heights = row.map((c) => contentBottom(c) - c.getBoundingClientRect().top)
        const spread = Math.max(...heights) - Math.min(...heights)
        if (spread > columnSlack) {
          problems.push(
            `columns of <${grid.tagName.toLowerCase()} class="${grid.className.slice(0, 50)}"> ` +
              `differ by ${px(spread)}`,
          )
        }
      }
      return problems
    },
    { columnSlack: COLUMN_SLACK_PX, edgeSlack: EDGE_SLACK_PX },
  )
}

test.describe("fluid layout at every width", () => {
  // Eighteen widths on one page take longer than a single check.
  test.describe.configure({ timeout: 120_000 })

  for (const view of VIEWS) {
    test(`${view.name} fills every width`, async ({ page }) => {
      await page.setViewportSize({ width: WIDTHS[0] ?? 320, height: 900 })
      await page.goto(view.path)
      const found: string[] = []
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: width < 800 ? 812 : 900 })
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        )
        for (const problem of await layoutProblems(page))
          found.push(`${String(width)}px: ${problem}`)
      }
      expect(found).toEqual([])
    })
  }

  test("every card on the board is exactly the same size, at every width", async ({ page }) => {
    await page.goto("/board")
    const found: string[] = []
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      const sizes = await page.locator("[data-board] article").evaluateAll((cards) =>
        cards.map((card) => {
          const box = card.getBoundingClientRect()
          return `${box.width.toFixed(1)}×${box.height.toFixed(1)}`
        }),
      )
      const distinct = [...new Set(sizes)]
      if (sizes.length < 2 || distinct.length !== 1) {
        found.push(
          `${String(width)}px: ${String(sizes.length)} cards in sizes ${distinct.join(", ")}`,
        )
      }
    }
    expect(found).toEqual([])
  })

  // A wide board puts a stage's cards side by side instead of stretching one card across it.
  for (const path of ["/board", "/board?risk=medium", "/board?column=done"]) {
    test(`no board card is wider than ${String(CARD_MAX_PX)}px from 768px up on ${path}`, async ({
      page,
    }) => {
      await page.goto(path)
      const found: string[] = []
      for (const width of WIDTHS.filter((w) => w >= 768)) {
        await page.setViewportSize({ width, height: 900 })
        const widths = await page
          .locator("[data-board] article")
          .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().width))
        if (widths.length === 0) found.push(`${String(width)}px: no cards`)
        const widest = Math.max(...widths)
        if (widest > CARD_MAX_PX) found.push(`${String(width)}px: a card is ${widest.toFixed(0)}px`)
      }
      expect(found).toEqual([])
    })
  }

  test("a short window keeps the board's first card in view", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto("/board")
    const card = page.locator("[data-board] a[data-card-link]").first()
    const box = await card.boundingBox()
    expect(box).not.toBeNull()
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(768)
  })
})
