import type { RunContext } from "../context"

// Simulated spec, build, review and approval. They exercise every stage for real (a real branch,
// commit, gate and PR) without calling a model, and say so in every artifact. Because nothing
// here implements the feature, the simulated approver always hands the decision to a person.

export const NOTE = "_Written by the simulated model client: no model was called for this run._"

export function latest(ctx: RunContext, kind: string): string | null {
  const found = ctx.artifacts.filter((a) => a.kind === kind).sort((a, b) => b.round - a.round)[0]
  return found?.markdown ?? null
}

function section(markdown: string | null, heading: string): string | null {
  if (markdown === null) return null
  const match = new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m").exec(markdown)
  const body = match?.[1]?.replace(NOTE, "").trim()
  return body === undefined || body === "" ? null : body
}

/** Where the simulated builder records its build note. */
export function notePath(ctx: RunContext): string {
  return `docs/factory/${ctx.job.slug}.md`
}

const flat = (text: string) => text.replace(/\s+/g, " ").trim()

export function fakeSpec(ctx: RunContext): string {
  const scope = flat(section(latest(ctx, "intake"), "Scope") ?? ctx.issue.title)
  const path = notePath(ctx)
  return `# ${flat(ctx.issue.title)}

> Issue #${ctx.job.issueNumber}: ${flat(ctx.issue.title)}

## Summary
- Turns the accepted scope into checkable criteria
- The simulated builder records the change as a build note
- \`checks.sh\` must keep passing
- App code stays untouched until a real model builds it

## Requirements
1. ${scope}

## Acceptance criteria
1. \`${path}\` exists and states the scope of issue #${ctx.job.issueNumber}.
2. \`bash factory/checks.sh\` passes on the branch.

## Files
- \`${path}\` (new)

## Out of scope
- Application code: the simulated model client does not write features.

## Assumptions
- A person reviews the pull request before anything reaches \`main\`.

${NOTE}
`
}

export function buildNote(ctx: RunContext): string {
  const scope = flat(section(latest(ctx, "intake"), "Scope") ?? ctx.issue.title)
  return `# Build note: ${flat(ctx.issue.title)}

Issue #${ctx.job.issueNumber}, round ${ctx.run.round}.

The simulated model client recorded this note instead of implementing the change, so every
stage of the factory (gate, reviews, approval, pull request) can be exercised without calling a
model.

## Scope

${scope}
`
}

export function fakeBuild(ctx: RunContext): string {
  const path = notePath(ctx)
  return `STATUS: READY

## Summary
- Recorded the scope as a build note on \`${ctx.job.branch ?? "the job branch"}\`
- One new file; no application code changed
- The gate runs \`checks.sh\` next
- A real model would implement the spec here

## Changes
- \`${path}\` (new)

## Acceptance criteria
- [x] 1. \`${path}\` states the scope: written this round.
- [ ] 2. \`bash factory/checks.sh\` passes: left to the gate.

## Validation
- Not run by the simulated client; the gate runs \`bash factory/checks.sh\`.

## Log
- Round ${ctx.run.round}: wrote the build note and pushed it.

${NOTE}
`
}

export function fakeReview(ctx: RunContext, reviewer: string): string {
  return `VERDICT: PASS

## Summary
- ${reviewer} review passed with no findings
- The round changes one documentation file
- Nothing to review in application code

## Findings
None.

## Notes
1. Round ${ctx.run.round} only adds \`${notePath(ctx)}\`. ${NOTE}
`
}

export function fakeDecision(ctx: RunContext): string {
  return `ESCALATE

## Summary
- Escalated: the simulated client recorded a build note, not the feature
- The gate and every review passed
- A person decides whether to merge the note or close the pull request

## Why
Nothing in this round implements issue #${ctx.job.issueNumber}. The approver only approves what it would merge itself, and a build note is not the change that was asked for.

## Acceptance criteria
1. Met: \`${notePath(ctx)}\` states the scope.
2. Met: the gate passed this round.

## For the human
Should this pull request be closed, or merged to keep the build note? The feature itself needs a run with the real model client.

${NOTE}
`
}
