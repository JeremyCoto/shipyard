import { expect, expectNoAxeViolations, expectNoPageOverflow, test } from "./helpers"

// The e2e server points Supabase at an address where nothing listens: these tests cover what a
// signed-out visitor sees and that sign-in heads to GitHub through Supabase, never a session.
const SUPABASE = "http://127.0.0.1:54399"

test.describe("try it, signed out", () => {
  test("explains the factory's state, the limits and the curated requests", async ({ page }) => {
    await page.goto("/try")
    await expect(page.getByRole("heading", { level: 1, name: "Try it" })).toBeVisible()
    const status = page.getByRole("region", { name: "The factory now" })
    await expect(status.getByText("0 of 20")).toBeVisible()
    await expect(status.getByText("After you sign in")).toBeVisible()

    const picker = page.getByRole("region", { name: "Pick a request" })
    await expect(picker.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible()
    await expect(picker.getByRole("radio")).toHaveCount(6)
    // Nothing is chosen for the visitor: every request starts unpicked.
    for (const radio of await picker.getByRole("radio").all()) await expect(radio).not.toBeChecked()
    await expect(picker.getByRole("button", { name: "Open the issue" })).toBeDisabled()
    // Signed out there is nothing to open, so the requests cannot be picked yet.
    for (const radio of await picker.getByRole("radio").all()) await expect(radio).toBeDisabled()
    await expect(picker.getByText("Sign in with GitHub first.")).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test("is listed in the navigation", async ({ page }) => {
    await page.goto("/board")
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Try it" })
      .click()
    await expect(page).toHaveURL(/\/try$/)
  })

  test("sign-in goes to Supabase's GitHub authorize step and comes back to /try", async ({
    page,
  }) => {
    let authorize: URL | undefined
    await page.route(`${SUPABASE}/**`, async (route) => {
      authorize = new URL(route.request().url())
      await route.fulfill({ status: 200, contentType: "text/html", body: "<title>GitHub</title>" })
    })
    await page.goto("/try")
    await page.getByRole("button", { name: "Sign in with GitHub" }).click()
    await expect.poll(() => authorize?.pathname).toBe("/auth/v1/authorize")
    expect(authorize?.searchParams.get("provider")).toBe("github")
    const back = new URL(authorize?.searchParams.get("redirect_to") ?? "")
    expect(back.pathname).toBe("/auth/callback")
    expect(back.searchParams.get("next")).toBe("/try")
  })

  test("a callback without a valid code says sign-in did not finish", async ({ page }) => {
    await page.goto("/auth/callback?next=/try")
    await expect(page).toHaveURL(/\/try\?auth=failed$/)
    await expect(
      page.getByRole("alert").filter({ hasText: "Sign-in did not finish" }),
    ).toBeVisible()
  })

  test("the callback never sends anyone to another site", async ({ page }) => {
    await page.goto("/auth/callback?next=https://evil.example")
    await expect(page).toHaveURL(/^http:\/\/localhost:3100\/try\?auth=failed$/)
  })

  test("fits a phone without sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto("/try")
    await expectNoPageOverflow(page)
  })
})

test.describe("operator, signed out", () => {
  test("asks to sign in and shows none of the controls", async ({ page }) => {
    await page.goto("/operator")
    await expect(page.getByRole("heading", { level: 1, name: "Operator" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Sign in with GitHub" })).toBeVisible()
    await expect(page.getByText("Kill switch", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("spinbutton")).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: /Pause the factory|Resume the factory/ }),
    ).toHaveCount(0)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/)
    await expectNoAxeViolations(page)
  })

  test("is kept out of search engines", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text()
    expect(robots).toContain("Disallow: /operator")
    expect(robots).toContain("Disallow: /auth/")
  })
})
