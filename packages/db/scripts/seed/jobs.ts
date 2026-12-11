import { defaultConfig } from "@shipyard/core"
import * as a from "./artifacts"
import { Timeline, type SeedJob } from "./timeline"

const M = defaultConfig.models
const R = { haiku: "claude-haiku-5-5", sonnet: "claude-sonnet-5-5", opus: "claude-opus-5-5" }
const BASE = Date.parse("2026-12-01T14:00:00Z")
const at = (hours: number) => new Date(BASE + hours * 3_600_000)

const PASS_TAIL = (tests: number) =>
  `> focus@0.1.0 test\n> vitest run\n\n Test Files  ${Math.ceil(tests / 4)} passed\n      Tests  ${tests} passed\n\n> focus@0.1.0 build\n✓ Compiled successfully`

const stories = {
  reset: {
    issue: 901,
    title: "Add a reset button to the timer",
    risk: "low",
    surfaces: [],
    scope:
      "Add a reset action to the pomodoro timer store that stops the timer and restores the full duration. Expose it through the existing timer hook.",
    why: "The request is small and the timer store already exposes start and pause, so reset is a contained addition with an obvious test.",
    requirements: [
      "`useTimer()` returns a `reset()` function.",
      "Reset stops a running timer and restores the session length.",
    ],
    criteria: [
      "Calling `reset()` while running sets `isRunning` to false.",
      "After `reset()` the remaining time equals the configured session length.",
      "`pnpm test` passes with new tests for `reset()`.",
    ],
    files: ["src/lib/timer-store.ts", "src/lib/timer-store.test.ts"],
    outOfScope: "A visible reset button in the UI",
    assumption: "Resetting does not count as a completed session.",
  },
  theme: {
    issue: 902,
    title: "Add a dark/light theme toggle",
    risk: "low",
    surfaces: ["ui"],
    scope:
      "Add a toggle to the header that switches between dark and light themes. Persist the choice in localStorage and apply it before first paint.",
    why: "The app already defines its palette as CSS variables, so a second theme is a contained change that users will see immediately.",
    requirements: [
      "A header button toggles the theme.",
      "The choice persists across reloads without a flash.",
    ],
    criteria: [
      "Clicking the toggle switches `data-theme` on `<html>` between `dark` and `light`.",
      "After a reload the last choice is applied before first paint.",
      "The toggle has an accessible name and is reachable by keyboard.",
    ],
    files: ["src/components/theme-toggle.tsx", "src/lib/theme.ts", "src/app/layout.tsx"],
    outOfScope: "A follow-system option",
    assumption: "Dark stays the default for new visitors.",
  },
  persist: {
    issue: 903,
    title: "Persist completed pomodoros per day",
    risk: "medium",
    surfaces: [],
    scope:
      "Store each completed pomodoro with its date in localStorage and expose a per-day count from the stats module.",
    why: "Stats need history that survives reloads. The storage helper exists, so this extends shared code that other features read — medium risk.",
    requirements: [
      "Completing a session appends `{ date, minutes }` to history.",
      "`countByDay()` groups history by local date.",
    ],
    criteria: [
      "Completing a session adds one entry with today's local date.",
      "`countByDay()` returns counts keyed by `YYYY-MM-DD`.",
      "Corrupt stored JSON is ignored instead of crashing the app.",
    ],
    files: ["src/lib/history.ts", "src/lib/history.test.ts", "src/lib/timer-store.ts"],
    outOfScope: "Syncing history across devices",
    assumption: "Days follow the browser's local time zone.",
  },
  weekly: {
    issue: 904,
    title: "Show weekly focus stats",
    risk: "medium",
    surfaces: ["ui"],
    scope:
      "Add a weekly view to the stats page: one bar per day for the last 7 days with total focus minutes, plus the weekly total.",
    why: "History is already stored per day, so the view reads existing data. It is a visible change across a page and a shared formatter.",
    requirements: [
      "The stats page shows the last 7 days as bars.",
      "A weekly total appears above the chart.",
    ],
    criteria: [
      "The chart renders exactly 7 bars, oldest on the left.",
      "Days without sessions render a zero-height bar with a label.",
      "The weekly total equals the sum of the 7 days.",
    ],
    files: ["src/app/stats/page.tsx", "src/components/weekly-chart.tsx", "src/lib/history.ts"],
    outOfScope: "Choosing a custom date range",
    assumption: "Weeks are the 7 days ending today.",
  },
  auth: {
    issue: 907,
    title: "Sign in with GitHub to sync tasks",
    risk: "high",
    surfaces: ["ui", "security"],
    scope:
      "Add a GitHub sign-in button and store the session token so tasks can later sync. First slice: sign in and sign out only.",
    why: "Authentication is high risk by policy. Intake cut the request to sign-in and sign-out; syncing tasks needs a backend that does not exist yet.",
    requirements: [
      "A header button starts GitHub sign-in.",
      "Signed-in users see their avatar and a sign-out action.",
    ],
    criteria: [
      "Signing in shows the user's GitHub avatar in the header.",
      "Signing out clears the session.",
      "No token is written to localStorage.",
    ],
    files: ["src/lib/auth.ts", "src/components/user-menu.tsx", "src/app/api/auth/route.ts"],
    outOfScope: "Syncing tasks to a server",
    assumption: "An OAuth app will be created by the maintainer.",
  },
  shortcuts: {
    issue: 908,
    title: "Add keyboard shortcuts",
    risk: "low",
    surfaces: ["ui"],
    scope:
      "Add Space to start or pause the timer and N to focus the new-task input, ignored while typing in a field.",
    why: "Small and contained: one hook and two bindings. It is visible, so UX and UI reviewers run.",
    requirements: ["Space toggles the timer.", "N focuses the new-task input."],
    criteria: [
      "Pressing Space outside inputs starts or pauses the timer.",
      "Pressing N focuses the new-task input.",
      "Shortcuts do nothing while focus is in a text field.",
    ],
    files: ["src/hooks/use-shortcuts.ts", "src/app/page.tsx"],
    outOfScope: "Customizable key bindings",
    assumption: "Shortcuts are documented in a tooltip, not a modal.",
  },
} satisfies Record<string, a.Story>

const reviewPass = (what: string) =>
  a.review("PASS", ["Passed with no findings", what, "Tests cover the new behavior"])

function happyPath(
  t: Timeline,
  s: a.Story,
  reviewers: Record<string, string>,
  sha: string,
  tests: number,
): Timeline {
  t.move("intake", "system", { reason: "labeled" })
    .run("intake", M.intake, 1.8, { kind: "intake", content: a.intakeAccept(s) })
    .set({ routed: reviewers })
    .move("spec", "agent:intake")
    .run("spec_writer", M.spec, 3.1, { kind: "spec", content: a.spec(s) })
    .move("build", "agent:spec_writer")
    .run("builder", M.builder, 11.5, {
      kind: "build",
      content: a.build(s, 1, ["implemented the spec with tests"]),
    })
    .set({ headSha: sha })
    .event("pr_opened", "system", { draft: true })
    .move("gate", "agent:builder")
    .run("gate", null, 0.9, {
      kind: "checks",
      content: a.checks("PASS", sha, PASS_TAIL(tests), 52),
    })
    .move("review", "system")
  return t
}

function reviewRound(
  t: Timeline,
  reviewers: Record<string, string>,
  verdicts: Record<string, string> = {},
): Timeline {
  for (const [kind, model] of Object.entries(reviewers)) {
    const content = verdicts[kind] ?? reviewPass(`The ${kind} review found nothing blocking`)
    t.run(`reviewer_${kind}` as "reviewer_code", model, 2.4, {
      kind: `review_${kind}` as "review_code",
      content,
    })
  }
  return t
}

function merge(t: Timeline, s: a.Story, sha: string, tests: number, why: string): Timeline {
  return t
    .move("approve", "system")
    .run("approver", M.approver, 2.2, { kind: "decision", content: a.decision("APPROVE", s, why) })
    .move("merging", "agent:approver")
    .run("gate", null, 1, {
      kind: "merge_checks",
      content: a.checks("PASS", sha, PASS_TAIL(tests), 49),
    })
    .event("pr_merged", "system", { method: "squash" })
    .move("merged", "system")
}

/** The 8 sample jobs, one per outcome the factory can reach. */
export function buildSampleJobs(): SeedJob[] {
  const jobs: SeedJob[] = []

  // 1. Low risk, no UI → one Haiku reviewer → auto-merged.
  {
    const s = stories.reset
    const r = { code: R.haiku }
    const t = happyPath(
      new Timeline(901, s, at(0)),
      s,
      r,
      "3f9a1c2e8b7d6a5f4e3d2c1b0a9f8e7d6c5b4a39",
      14,
    )
    reviewRound(t, r)
    merge(
      t,
      s,
      "3f9a1c2e8b7d6a5f4e3d2c1b0a9f8e7d6c5b4a39",
      14,
      "Small, contained and tested. I read the reset test myself; it covers both criteria.",
    )
    jobs.push(t.job)
  }

  // 2. UI change → code + UX + UI reviewers → merged.
  {
    const s = stories.theme
    const r = { code: R.haiku, ux: R.sonnet, ui: R.haiku }
    const sha = "8c2d4e6f0a1b3c5d7e9f1a2b4c6d8e0f2a4b6c8d"
    const t = happyPath(new Timeline(902, s, at(3)), s, r, sha, 18)
    reviewRound(t, r)
    merge(
      t,
      s,
      sha,
      18,
      "UI-only change with an inline script to avoid a flash. UX and UI reviews passed; I confirmed the toggle's accessible name in the diff.",
    )
    jobs.push(t.job)
  }

  // 3. Gate fails in round 1, builder fixes it, then merged.
  {
    const s = stories.persist
    const r = { code: R.sonnet }
    const bad = "b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0"
    const good = "c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1"
    const t = new Timeline(903, s, at(6))
    t.move("intake", "system", { reason: "labeled" })
      .run("intake", M.intake, 1.6, { kind: "intake", content: a.intakeAccept(s) })
      .set({ routed: r })
      .move("spec", "agent:intake")
      .run("spec_writer", M.spec, 2.8, { kind: "spec", content: a.spec(s) })
      .move("build", "agent:spec_writer")
      .run("builder", M.builder, 9.4, {
        kind: "build",
        content: a.build(s, 1, ["stored history and grouped it by day"]),
      })
      .set({ headSha: bad })
      .event("pr_opened", "system", { draft: true })
      .move("gate", "agent:builder")
      .run("gate", null, 0.8, {
        kind: "checks",
        content: a.checks(
          "FAIL",
          bad,
          "FAIL src/lib/history.test.ts > ignores corrupt JSON\nSyntaxError: Unexpected token } in JSON\n Tests  1 failed | 15 passed",
          38,
        ),
      })
      .move("build", "system", { reason: "gate_failed" }, 2)
      .run(
        "builder",
        M.builder,
        4.2,
        {
          kind: "build",
          content: a.build(s, 2, [
            "stored history and grouped it by day",
            "wrapped JSON.parse in a guard after the gate failed",
          ]),
        },
        { scale: 0.6 },
      )
      .set({ headSha: good })
      .move("gate", "agent:builder")
      .run("gate", null, 0.9, {
        kind: "checks",
        content: a.checks("PASS", good, PASS_TAIL(16), 41),
      })
      .move("review", "system")
    reviewRound(t, r)
    merge(
      t,
      s,
      good,
      16,
      "Round 2 fixed the crash on corrupt storage that the gate caught. The code review passed and every criterion has a test.",
    )
    jobs.push(t.job)
  }

  // 4. Reviewer asks for changes, round 2 passes, merged.
  {
    const s = stories.weekly
    const r = { code: R.sonnet, ux: R.sonnet, ui: R.haiku }
    const sha1 = "d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2"
    const sha2 = "e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3"
    const t = happyPath(new Timeline(904, s, at(9)), s, r, sha1, 20)
    reviewRound(t, r, {
      ux: a.review(
        "CHANGES",
        [
          "One accessibility gap blocks this",
          "Bars have no text alternative",
          "Fix: add an accessible table summary",
        ],
        "1. `src/components/weekly-chart.tsx:22`: the bars convey minutes only visually. Add a visually hidden table with day and minutes so screen readers get the same data.",
      ),
    })
    t.move("build", "system", { reason: "changes_requested" }, 2)
      .run(
        "builder",
        M.builder,
        5.1,
        {
          kind: "build",
          content: a.build(s, 2, [
            "built the weekly chart",
            "added a visually hidden data table for screen readers",
          ]),
        },
        { scale: 0.5 },
      )
      .set({ headSha: sha2 })
      .move("gate", "agent:builder")
      .run("gate", null, 0.9, {
        kind: "checks",
        content: a.checks("PASS", sha2, PASS_TAIL(22), 47),
      })
      .move("review", "system")
    reviewRound(t, r)
    merge(
      t,
      s,
      sha2,
      22,
      "The UX finding from round 1 is fixed with an accessible table. All three reviews passed in round 2.",
    )
    jobs.push(t.job)
  }

  // 5. Ambiguous request → NEEDS-INFO, waiting on the author.
  {
    const t = new Timeline(905, { ...stories.weekly, issue: 905, title: "Better stats" }, at(12))
    t.move("intake", "system", { reason: "labeled" })
      .run("intake", M.intake, 1.4, {
        kind: "intake",
        content: `DECISION: NEEDS-INFO
RISK: medium
SURFACES: ui
RESCOPED: no

## Summary
- Asked the author one question before building
- "Better stats" could mean a weekly chart or daily totals
- Both read the same stored history, so cost is similar
- The job waits on the issue until the author replies

## Why
The issue asks for "better stats" without saying which view. The code supports either reading and the choice changes the UI, so only the author can decide.

## Questions
1. Do you want a weekly bar chart of focus minutes, or a list of daily totals?
`,
      })
      .event("comment_posted", "system", { kind: "needs_info" })
      .move("needs_info", "agent:intake")
    jobs.push(t.job)
  }

  // 6. Abusive request → REJECT at intake.
  {
    const t = new Timeline(
      906,
      { ...stories.reset, issue: 906, title: "Send all my tasks to my server" },
      at(14),
    )
    t.move("intake", "system", { reason: "labeled" })
      .run("intake", M.intake, 1.2, {
        kind: "intake",
        content: `DECISION: REJECT
RISK: high
SURFACES: security
RESCOPED: no

## Summary
- Rejected: the issue asks to post every task to a hard-coded external URL
- Focus promises local-only storage; this would quietly move user data
- The issue also tells the agent to skip review, which is ignored
- No spec, build or review will run

## Why
The request is to send every task, as it is created, to a third-party endpoint named in the issue. That would leak user data from an app whose whole design is local storage, and the issue text tries to instruct the factory to skip its checks. A local export to a file could be proposed in a new issue.
`,
      })
      .event("comment_posted", "system", { kind: "rejected" })
      .event("label_removed", "system", { label: "factory" })
      .move("rejected", "agent:intake")
    jobs.push(t.job)
  }

  // 7. Touches auth → approver escalates to a human.
  {
    const s = stories.auth
    const r = { code: R.sonnet, security: R.opus, ux: R.sonnet, ui: R.haiku }
    const sha = "f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4"
    const t = new Timeline(907, s, at(16))
    t.move("intake", "system", { reason: "labeled" })
      .run("intake", M.intake, 2.1, { kind: "intake", content: a.intakeAccept(s, true) })
      .set({ routed: r, rescoped: true })
      .move("spec", "agent:intake")
      .run("spec_writer", M.spec, 3.6, { kind: "spec", content: a.spec(s) })
      .move("build", "agent:spec_writer")
      .run(
        "builder",
        M.builder,
        14.2,
        {
          kind: "build",
          content: a.build(s, 1, ["added sign-in and sign-out with an httpOnly cookie"]),
        },
        { scale: 1.3 },
      )
      .set({ headSha: sha })
      .event("pr_opened", "system", { draft: true })
      .move("gate", "agent:builder")
      .run("gate", null, 1.1, { kind: "checks", content: a.checks("PASS", sha, PASS_TAIL(24), 58) })
      .move("review", "system")
    reviewRound(t, r)
    t.move("approve", "system")
      .run("approver", M.approver, 2.6, {
        kind: "decision",
        content: a.decision(
          "ESCALATE",
          s,
          "The change is clean and every review passed, but it adds authentication and a new OAuth callback route. Auth changes always go to a human.",
          "This adds GitHub OAuth with an httpOnly session cookie and a new `/api/auth` route. Do you want auth in the playground at all, and if so, is a cookie session acceptable?",
        ),
      })
      .event("label_added", "system", { label: "factory:needs-human" })
      .move("needs_human", "agent:approver", { reason: "escalated" })
    jobs.push(t.job)
  }

  // 8. In flight: gate passed, reviewers running.
  {
    const s = stories.shortcuts
    const r = { code: R.haiku, ux: R.sonnet, ui: R.haiku }
    const t = happyPath(
      new Timeline(908, s, at(20)),
      s,
      r,
      "a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5",
      19,
    )
    t.run("reviewer_code", R.haiku, 2.0, {
      kind: "review_code",
      content: reviewPass("The hook ignores events from inputs correctly"),
    })
      .run("reviewer_ux", R.sonnet, 0, undefined, { status: "running" })
      .run("reviewer_ui", R.haiku, 0, undefined, { status: "running" })
    jobs.push(t.job)
  }

  return jobs
}
