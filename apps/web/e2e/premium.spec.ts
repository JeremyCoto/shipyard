import { expect, expectNoAxeViolations, expectNoPageOverflow, test } from "./helpers"

// Phase 4.7: the board reads left to right, and no text anywhere is set vertically.

const PAGES = [
  "/",
  "/board",
  "/board?risk=high",
  "/jobs/907-sign-in-with-github",
  "/replay",
  "/architecture",
  "/docs/usage",
  "/docs/decisions",
  "/docs/decisions/001-separate-control-execution-data-planes",
]

for (const path of PAGES) {
  test(`no vertical or rotated text on ${path}`, async ({ page }) => {
    await page.goto(path)
    const offenders = await page.evaluate(() => {
      const rotated = (transform: string) => {
        if (transform === "none") return false
        const m = new DOMMatrixReadOnly(transform)
        // Any rotation or skew shows up off the diagonal.
        return Math.abs(m.b) > 0.001 || Math.abs(m.c) > 0.001
      }
      const found: string[] = []
      for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
        const own = [...el.childNodes].some(
          (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
        )
        if (!own) continue
        const style = getComputedStyle(el)
        const vertical = style.writingMode !== "horizontal-tb"
        const turned = style.rotate !== "none" || rotated(style.transform)
        if (vertical || turned) found.push(`${el.tagName} "${el.innerText.trim().slice(0, 30)}"`)
      }
      return found
    })
    expect(offenders).toEqual([])
  })
}

test.describe("board stages", () => {
  test("only stages with jobs are columns; the rest share one line", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto("/board")
    const columns = page.getByRole("region", { name: "Board columns" })
    await expect(columns.locator("section")).toHaveCount(4)
    for (const name of ["Intake", "Review", "Needs human", "Done"]) {
      await expect(columns.getByRole("heading", { name, exact: true })).toBeVisible()
    }
    const line = page.locator("[data-empty-stages]")
    await expect(line).toContainText("Empty right now:")
    await expect(line.getByRole("link")).toHaveText(["Spec", "Build", "Gate", "Approve"])

    // The four columns fill the width: no arrows, no sideways scroll.
    expect(await columns.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    // From the left gutter to the right one, and every column as wide as the others.
    const fit = await columns.evaluate((el) => {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      const cols = [...el.querySelectorAll("section")].map((s) => s.getBoundingClientRect())
      return {
        start: (cols[0]?.left ?? 0) - (box.left + parseFloat(style.paddingLeft)),
        end: box.right - parseFloat(style.paddingRight) - (cols.at(-1)?.right ?? 0),
        widths: [...new Set(cols.map((c) => c.width.toFixed(1)))],
      }
    })
    expect(Math.abs(fit.start)).toBeLessThan(1)
    expect(Math.abs(fit.end)).toBeLessThan(1)
    expect(fit.widths).toHaveLength(1)
    await expectNoPageOverflow(page)
  })

  test("an empty stage explains itself and opens the board on it", async ({ page }) => {
    await page.goto("/board")
    const spec = page.locator("[data-empty-stages]").getByRole("link", { name: "Spec" })
    await spec.hover()
    await expect(page.getByRole("tooltip")).toContainText("acceptance criterion")
    await spec.click()
    await expect(page).toHaveURL(/column=spec/)
    await expect(page.getByRole("heading", { name: "Nothing in Spec right now" })).toBeVisible()
    await page.getByRole("link", { name: "Show every stage" }).click()
    await expect(page).toHaveURL(/\/board$/)
    await expect(page.locator("[data-empty-stages]")).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test("filters apply the same rule", async ({ page }) => {
    await page.goto("/board?risk=high")
    const columns = page.getByRole("region", { name: "Board columns" })
    await expect(columns.locator("section")).toHaveCount(2)
    await expect(page.locator("[data-empty-stages]").getByRole("link")).toHaveText([
      "Intake",
      "Spec",
      "Build",
      "Gate",
      "Review",
      "Approve",
    ])
    const spec = page.locator("[data-empty-stages]").getByRole("link", { name: "Spec" })
    await expect(spec).toHaveAttribute("href", /risk=high/)
  })
})

test.describe("nothing is clipped", () => {
  for (const width of [1440, 1024, 768]) {
    test(`pipeline labels and card footers fit at ${String(width)}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto("/board")
      const clipped = await page.evaluate(() => {
        const out: string[] = []
        for (const el of document.querySelectorAll<HTMLElement>(
          '[aria-label="Factory pipeline"] button span.truncate',
        )) {
          if (el.scrollWidth > el.clientWidth) out.push(`label ${el.innerText}`)
        }
        for (const card of document.querySelectorAll<HTMLElement>("article")) {
          const box = card.getBoundingClientRect()
          for (const child of card.querySelectorAll<HTMLElement>("span, a")) {
            // Chips folded into "+N" stay laid out but invisible, so they can be measured again.
            if (getComputedStyle(child).visibility !== "visible") continue
            const r = child.getBoundingClientRect()
            if (r.width > 0 && r.right > box.right + 0.5) out.push(`card ${child.innerText}`)
          }
        }
        return out
      })
      expect(clipped).toEqual([])
    })
  }
})

// Chips grow after the first paint when the web font replaces the fallback one, by how much
// depends on the machine's fallback font. Whatever the cause, a row whose chips grow must fold
// them again instead of letting them spill out of the card.
test("card chips fold again when they grow after the first paint", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/board")
  await page.addStyleTag({ content: "[data-chip] { letter-spacing: 0.3em; }" })
  const spilled = () =>
    page.evaluate(() => {
      // Every visible chip, and the "+N" pill after them, ends inside its own row.
      const out: string[] = []
      for (const row of document.querySelectorAll<HTMLElement>(
        '[aria-label="Checks this round"]',
      )) {
        const box = row.getBoundingClientRect()
        for (const item of row.children) {
          if (getComputedStyle(item).visibility === "hidden") continue
          const right = item.getBoundingClientRect().right
          if (right > box.right + 0.5)
            out.push(
              `${(item as HTMLElement).innerText} by ${String(Math.round(right - box.right))}px`,
            )
        }
      }
      return out
    })
  await expect.poll(spilled).toEqual([])
  // Folding is not hiding everything: each row still shows its first chip.
  const rows = page.locator('[aria-label="Checks this round"]')
  for (const row of await rows.all()) {
    await expect(row.locator("[data-chip]").first()).toBeVisible()
  }
})

// One grid everywhere: every band that starts at the page's edge puts its content on the same
// gutter line as the top bar, nothing in the page pokes out to the left of it, and icons sit
// on the middle of the text beside them.
const ALIGN_PAGES = [
  "/",
  "/board",
  "/jobs/907-sign-in-with-github",
  "/replay",
  "/architecture",
  "/docs/usage",
  "/docs/decisions",
]
const TOLERANCE = 1

for (const width of [1440, 390]) {
  for (const path of ALIGN_PAGES) {
    test(`alignment on ${path} at ${String(width)}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)
      const report = await page.evaluate((tolerance) => {
        const visible = (el: Element) => {
          const r = el.getBoundingClientRect()
          const s = getComputedStyle(el)
          return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none"
        }
        // Content kept only for screen readers (the sr-only pattern, under any class name) is
        // clipped to a pixel: it has no place on the grid.
        const visuallyHidden = (el: Element) => {
          for (let node: Element | null = el; node; node = node.parentElement) {
            const s = getComputedStyle(node)
            const r = node.getBoundingClientRect()
            if (
              s.position === "absolute" &&
              s.overflow === "hidden" &&
              r.width <= 1 &&
              r.height <= 1
            )
              return true
          }
          return false
        }
        const main = document.querySelector("main")
        const bar = document.querySelector("[data-topbar]")
        if (!main || !bar) return { problems: ["no main or top bar"], icons: 0, bands: 0 }
        const mainLeft = main.getBoundingClientRect().left
        const barStyle = getComputedStyle(bar)
        const gutter = bar.getBoundingClientRect().left + parseFloat(barStyle.paddingLeft)
        const problems: string[] = []
        let icons = 0
        let bands = 0

        // The top bar's first glyph or word sits on the gutter.
        const lead = [...bar.querySelectorAll("svg, a, [aria-current='page']")].find(visible)
        const leadLeft = lead?.getBoundingClientRect().left ?? -1
        if (Math.abs(leadLeft - gutter) > tolerance + 3) {
          problems.push(`top bar lead at ${leadLeft.toFixed(1)}, gutter ${gutter.toFixed(1)}`)
        }

        // Full-width bands put their content on the same line.
        for (const band of main.querySelectorAll<HTMLElement>(".gutter-x")) {
          const r = band.getBoundingClientRect()
          if (!visible(band) || Math.abs(r.left - mainLeft) > tolerance) continue
          bands += 1
          const start = r.left + parseFloat(getComputedStyle(band).paddingLeft)
          if (Math.abs(start - gutter) > tolerance) {
            problems.push(`band "${band.innerText.slice(0, 30)}" starts at ${start.toFixed(1)}`)
          }
        }

        // No text sits left of the gutter (scrolled-away content excluded).
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement
          if (!parent || !(node.textContent ?? "").trim() || !visible(parent)) continue
          if (parent.closest(".sr-only, [aria-hidden='true']") || visuallyHidden(parent)) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          const rect = range.getBoundingClientRect()
          if (rect.width < 1 || rect.right < mainLeft) continue
          const scroller = parent.closest<HTMLElement>("[class*='overflow-x-auto']")
          if (scroller && scroller.scrollLeft > 0) continue
          if (rect.left < gutter - tolerance) {
            problems.push(
              `text "${(node.textContent ?? "").trim().slice(0, 24)}" at ${rect.left.toFixed(1)}`,
            )
          }
        }

        // Icons are centered on the line of text they label.
        for (const svg of document.querySelectorAll<SVGElement>("svg.lucide")) {
          const parent = svg.parentElement
          if (!parent || !visible(svg) || parent.closest("[aria-hidden='true']") !== null) continue
          const text = [...parent.childNodes].find(
            (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
          )
          if (!text) continue
          const range = document.createRange()
          range.selectNodeContents(text)
          const rects = range.getClientRects()
          const line = rects[0]
          if (!line || rects.length > 1) continue
          icons += 1
          const icon = svg.getBoundingClientRect()
          const delta = icon.top + icon.height / 2 - (line.top + line.height / 2)
          if (Math.abs(delta) > tolerance) {
            problems.push(
              `icon by "${(text.textContent ?? "").trim().slice(0, 24)}" off by ${delta.toFixed(1)}`,
            )
          }
        }
        return { problems, icons, bands }
      }, TOLERANCE)
      expect(report.problems).toEqual([])
      // The checks must have had something to measure.
      expect(report.bands).toBeGreaterThan(0)
      // The docs text carries no icon labels; every other page does.
      if (!path.startsWith("/docs")) expect(report.icons).toBeGreaterThan(0)
    })
  }
}
