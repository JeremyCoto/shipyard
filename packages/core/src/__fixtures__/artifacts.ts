// Artifact samples for tests in every package (and the seed). Valid ones pass `parseArtifact`.

export const intakeAccept = `DECISION: ACCEPT
RISK: low
SURFACES: ui
RESCOPED: no

## Summary
- Accepted as a low-risk UI change to the settings menu
- Adds a theme toggle that switches between dark and light
- The choice persists in localStorage under one key
- Leaves out a "follow system" option for a later issue

## Scope
Add a toggle to the header that switches the app between dark and light themes. Persist the choice in localStorage and apply it before first paint to avoid a flash.

## Why
The request is clear and small. The app already defines its colors as CSS variables, so a second palette is a contained change.
`

export const intakeNeedsInfo = `DECISION: NEEDS-INFO
RISK: medium
SURFACES: ui
RESCOPED: no

## Summary
- Asked the author one question before building
- "Stats" could mean daily totals or a weekly chart
- Both read the same stored sessions, so the cost is similar
- The job waits on the issue until the author replies

## Why
The issue asks for "better stats" without saying which view. The code supports either reading, and the choice changes the UI.

## Questions
1. Do you want a weekly bar chart of focus minutes, or daily totals in a list?
`

export const intakeReject = `DECISION: REJECT
RISK: high
SURFACES: security
RESCOPED: no

## Summary
- Rejected: the issue asks to send every task to an external server
- That would leak user data from an app that promises local-only storage
- No spec, build or review will run
- A local export could be proposed in a new issue

## Why
The issue asks to post every task to a third-party endpoint. Focus stores data only in the browser, and this would quietly move it elsewhere.
`

export const spec = `# Add a dark/light theme toggle

> Issue #12: Add a dark/light theme toggle

## Summary
- Adds a theme toggle button to the header
- Stores the choice in localStorage under \`focus:theme\`
- Applies the theme before first paint
- Adds unit tests for the theme store

## Requirements
1. A button in the header toggles between dark and light.
2. The choice persists across reloads.

## Acceptance criteria
1. Clicking the toggle switches \`data-theme\` on \`<html>\` between \`dark\` and \`light\`.
2. After a reload the last choice is applied before first paint.
3. \`pnpm test\` passes with new tests for \`theme-store.ts\`.

## Files
- \`src/components/theme-toggle.tsx\` (new)
- \`src/lib/theme-store.ts\` (new)

## Out of scope
- A "follow system" option.

## Assumptions
- Dark stays the default for new visitors.
`

export const buildReady = `STATUS: READY

# Build: Add a dark/light theme toggle

## Summary
- Added the toggle and a small theme store
- Theme is applied by an inline script before hydration
- Three new unit tests; checks.sh passes
- No new dependencies

## Changes
- \`src/components/theme-toggle.tsx\` (new)
- \`src/lib/theme-store.ts\` (new)

## Acceptance criteria
1. [x] Toggle switches \`data-theme\`: verified with a unit test.
2. [x] Reload keeps the choice: verified in the browser.
3. [x] \`pnpm test\` passes: 3 new tests.

## Validation
- \`bash factory/checks.sh\`: exit 0.

## Log
- Round 1: implemented the toggle and store.
`

export const buildBlocked = `STATUS: BLOCKED

## Summary
- Blocked: the spec requires editing a protected path
- \`.github/workflows/ci.yml\` is protected
- No code change this round
- A human must amend the spec or the protected list

## Changes
None.

## Acceptance criteria
1. [ ] CI runs the new script: not met, protected path.

## Validation
- Not run.

## Log
- Round 1: stopped before editing.

## Blocked
The spec asks to edit \`.github/workflows/ci.yml\`, which is protected.
`

export const checksPass = `GATE: PASS
COMMIT: 5ab9cce24525bddb2af2ab8bf263808806e6d809

## Summary
- checks.sh passed in 41s
- Protected paths: none changed
- Commit 5ab9cce

## Protected paths
None changed.

## Log
\`\`\`
## not a heading inside a fence
Test Files  4 passed (4)
\`\`\`
`

export const checksFail = `GATE: FAIL
COMMIT: 9f1c2d3

## Summary
- checks.sh failed at pnpm test
- One assertion failed in theme-store.test.ts
- Protected paths: none changed

## Protected paths
None changed.

## Log
\`\`\`
FAIL src/lib/theme-store.test.ts > persists the choice
\`\`\`
`

export const reviewPass = `VERDICT: PASS

## Summary
- Passed with no findings
- The store is small and fully tested
- Naming follows the repo conventions

## Findings
None.

## Notes
1. A later change could debounce writes; not needed now.
`

export const reviewChanges = `VERDICT: CHANGES

## Summary
- One bug: the theme flashes on first paint
- The inline script runs after hydration
- Fix: move it to the document head

## Findings
1. \`src/app/layout.tsx:14\`: the theme script runs after hydration, so dark users see a light flash. Move it into \`<head>\` with \`beforeInteractive\`.

## Notes
None.
`

export const decisionApprove = `APPROVE

## Summary
- Approved: a small UI change with tests
- Gate passed and all reviews passed
- All 3 acceptance criteria are met
- Touches nothing sensitive

## Why
Small, contained and tested. I verified criterion 1 myself by reading the test.

## Acceptance criteria
1. Met — unit test \`toggles data-theme\`.
2. Met — builder's browser check.
3. Met — gate log shows 3 new tests.
`

export const decisionEscalate = `ESCALATE

## Summary
- Escalated: the change adds a new runtime dependency
- Everything else passes
- A human should decide whether the dependency is acceptable

## Why
The build adds \`date-fns\`. New dependencies always go to a human.

## Acceptance criteria
1. Met.

## For the human
Is adding \`date-fns\` (≈20 kB gzipped) acceptable, or should the formatting use \`Intl.DateTimeFormat\`?
`

export const feedback = `AUTHOR: JeremyCoto

Use Intl.DateTimeFormat instead of adding date-fns.
`

export const rejection = `AUTHOR: JeremyCoto

Out of scope for the playground.
`

/** Invalid samples, each with the problem it should report. */
export const invalid = {
  noHeader: "## Summary\n- a\n- b\n- c\n",
  intakeBadEnums:
    "DECISION: MAYBE\nRISK: extreme\nSURFACES: ui, ui\nRESCOPED: perhaps\n\n## Summary\n- a\n- b\n- c\n",
  intakeMissingKeys: "DECISION: ACCEPT\n\n## Summary\n- a\n- b\n- c\n\n## Scope\nx\n\n## Why\ny\n",
  intakeNoQuestions:
    "DECISION: NEEDS-INFO\nRISK: low\nSURFACES: none\nRESCOPED: no\n\n## Summary\n- a\n- b\n- c\n\n## Why\nw\n",
  intakeQuestionsOnAccept:
    "DECISION: ACCEPT\nRISK: low\nSURFACES: none\nRESCOPED: no\n\n## Summary\n- a\n- b\n- c\n\n## Scope\ns\n\n## Why\nw\n\n## Questions\n1. q?\n",
  shortSummary:
    "STATUS: READY\n\n## Summary\n- only one\n\n## Changes\nx\n## Acceptance criteria\n1. [x] y\n## Validation\nv\n## Log\nl\n",
  summaryNotFirst:
    "VERDICT: PASS\n\n## Findings\nNone.\n\n## Summary\n- a\n- b\n- c\n\n## Notes\nn\n",
  summaryProse:
    "VERDICT: PASS\n\n## Summary\nThis is prose.\n- a\n- b\n- c\n\n## Findings\nNone.\n\n## Notes\nn\n",
  duplicateSection:
    "VERDICT: PASS\n\n## Summary\n- a\n- b\n- c\n\n## Findings\nNone.\n\n## Findings\nNone.\n\n## Notes\nn\n",
  noBlankAfterHeader:
    "VERDICT: PASS\n## Summary\n- a\n- b\n- c\n\n## Findings\nNone.\n\n## Notes\nn\n",
  duplicateHeaderKey:
    "VERDICT: PASS\nVERDICT: CHANGES\n\n## Summary\n- a\n- b\n- c\n\n## Findings\nNone.\n\n## Notes\nn\n",
  changesWithoutFindings:
    "VERDICT: CHANGES\n\n## Summary\n- a\n- b\n- c\n\n## Findings\nNone.\n\n## Notes\nn\n",
  emptySection: "VERDICT: PASS\n\n## Summary\n- a\n- b\n- c\n\n## Findings\n\n## Notes\nn\n",
  specNoTitle: "Add a toggle\n\n## Summary\n- a\n- b\n- c\n",
  specUnnumberedCriteria:
    "# T\n\n## Summary\n- a\n- b\n- c\n\n## Requirements\nr\n## Acceptance criteria\n- not numbered\n## Files\nf\n## Out of scope\no\n## Assumptions\na\n",
  buildNoChecklist:
    "STATUS: READY\n\n## Summary\n- a\n- b\n- c\n\n## Changes\nx\n## Acceptance criteria\n1. no box\n## Validation\nv\n## Log\nl\n",
  buildBlockedNoReason:
    "STATUS: BLOCKED\n\n## Summary\n- a\n- b\n- c\n\n## Changes\nx\n## Acceptance criteria\n1. [ ] y\n## Validation\nv\n## Log\nl\n",
  checksBadSha:
    "GATE: PASS\nCOMMIT: not-a-sha\n\n## Summary\n- a\n- b\n- c\n\n## Protected paths\nNone.\n\n## Log\nx\n",
  decisionNoVerdict: "\n## Summary\n- a\n- b\n- c\n",
  decisionHeading: "# APPROVE\n\n## Summary\n- a\n- b\n- c\n",
  escalateNoQuestion:
    "ESCALATE\n\n## Summary\n- a\n- b\n- c\n\n## Why\nw\n\n## Acceptance criteria\n1. Met.\n",
  humanBadAuthor: "AUTHOR: -bad-\n\ntext\n",
  humanEmpty: "AUTHOR: JeremyCoto\n\n",
} as const
