import type { RunContext } from "../context"

// Simulated spec, build, review and approval. They exercise every stage for real (a real branch,
// commit, gate and PR) without calling a model, and say so in every artifact. The deliverable is
// a build note, which the spec says, so a low-risk job can merge on its own. A `factory:sim:*`
// label (set by a maintainer, never the issue text) plays one branch of the pipeline on purpose.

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

/** Where the gate-fail scenario's test lives: it checks the build note lists its checks. */
export function notePathTest(ctx: RunContext): string {
  return `src/factory/${ctx.job.slug}.test.ts`
}

const scenario = (ctx: RunContext) => ctx.simulation.scenario
/** Round 1 of a scenario leaves out what its gate or reviewer then asks for. */
const firstTry = (ctx: RunContext, name: string) => scenario(ctx) === name && ctx.run.round === 1

export function buildNote(ctx: RunContext): string {
  const scope = flat(section(latest(ctx, "intake"), "Scope") ?? ctx.issue.title)
  const parts = [
    `# Build note: ${flat(ctx.issue.title)}`,
    `Issue #${ctx.job.issueNumber}, round ${ctx.run.round}.`,
    "The simulated model client recorded this note instead of implementing the change, so every\nstage of the factory (gate, reviews, approval, pull request) can be exercised without calling a\nmodel.",
    `## Scope\n\n${scope}`,
  ]
  if (!firstTry(ctx, "gate-fail"))
    parts.push("## Checks\n\n`bash factory/checks.sh` must pass on the branch.")
  if (!firstTry(ctx, "changes")) parts.push(`## Links\n\n- Issue: ${ctx.job.issueUrl}`)
  return `${parts.join("\n\n")}\n`
}

/** The test the gate-fail scenario ships: it fails until the note has its Checks section. */
export function noteTest(ctx: RunContext): string {
  return `import { readFileSync } from "node:fs"
import { expect, it } from "vitest"

// Written by the simulated model client for the gate-fail scenario of issue #${ctx.job.issueNumber}.
it("the build note for #${ctx.job.issueNumber} lists its checks", () => {
  const note = readFileSync("${notePath(ctx)}", "utf8")
  expect(note).toContain("## Checks")
})
`
}

function buildLog(ctx: RunContext): string {
  const round = ctx.run.round
  if (round === 1) return `Round 1: wrote the build note and pushed it.`
  if (scenario(ctx) === "gate-fail")
    return `Round ${round}: the gate failed on the note's test; added the missing Checks section.`
  if (scenario(ctx) === "changes")
    return `Round ${round}: the code review asked for a link to the issue; added a Links section.`
  if (latest(ctx, "feedback") !== null)
    return `Round ${round}: applied the person's feedback and pushed the note again.`
  return `Round ${round}: rewrote the build note and pushed it.`
}

export function fakeBuild(ctx: RunContext): string {
  const path = notePath(ctx)
  const extra = scenario(ctx) === "gate-fail" ? `\n- \`${notePathTest(ctx)}\` (new)` : ""
  return `STATUS: READY

## Summary
- Recorded the scope as a build note on \`${ctx.job.branch ?? "the job branch"}\`
- One new file; no application code changed
- The gate runs \`checks.sh\` next
- A real model would implement the spec here

## Changes
- \`${path}\` (new)${extra}

## Acceptance criteria
- [x] 1. \`${path}\` states the scope: written this round.
- [ ] 2. \`bash factory/checks.sh\` passes: left to the gate.

## Validation
- Not run by the simulated client; the gate runs \`bash factory/checks.sh\`.

## Log
- ${buildLog(ctx)}

${NOTE}
`
}

export function fakeReview(ctx: RunContext, reviewer: string): string {
  if (reviewer === "code" && firstTry(ctx, "changes")) {
    return `VERDICT: CHANGES

## Summary
- One finding: the build note does not link the issue it answers
- Anyone reading the note on \`main\` cannot find the request
- Fix: add a Links section with the issue URL

## Findings
1. \`${notePath(ctx)}\`: there is no link to issue #${ctx.job.issueNumber}. Add a \`## Links\` section with ${ctx.job.issueUrl}.

## Notes
1. ${NOTE}
`
  }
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

function escalation(ctx: RunContext): { why: string; question: string } | null {
  if (ctx.job.surfaces.includes("security"))
    return {
      why: "It touches security-sensitive code. The approver never merges a security change alone.",
      question: "Every check and review passed. Merge the pull request, or ask for changes?",
    }
  if (ctx.job.risk === "high")
    return {
      why: "Intake rated it high risk, and high-risk changes always go to a person.",
      question: "Every check and review passed. Merge the pull request, or ask for changes?",
    }
  if (scenario(ctx) === "escalate" && latest(ctx, "feedback") === null)
    return {
      why: "The escalate scenario stops here on purpose, to show the factory handing a decision to a person.",
      question:
        "Keep the build note as it is, or change it? Answer with `/factory feedback <text>` for one more round, or merge the pull request.",
    }
  return null
}

export function fakeDecision(ctx: RunContext): string {
  const escalated = escalation(ctx)
  if (escalated === null) {
    return `APPROVE

## Summary
- Approved: the spec's two criteria are met this round
- The gate and every routed review passed
- One documentation file changed, nothing sensitive

## Why
The spec asks for the build note and a passing gate, and both hold. I read \`${notePath(ctx)}\` on the branch myself.

## Acceptance criteria
1. Met: \`${notePath(ctx)}\` states the scope.
2. Met: the gate passed this round.

${NOTE}
`
  }
  return `ESCALATE

## Summary
- Escalated: a person decides before this merges
- The gate and every review passed
- The pull request is ready for review

## Why
${escalated.why}

## Acceptance criteria
1. Met: \`${notePath(ctx)}\` states the scope.
2. Met: the gate passed this round.

## For the human
${escalated.question}

${NOTE}
`
}
