// Builders for realistic, contract-valid sample artifacts. Every output is parsed with
// @shipyard/core before it reaches seed.sql.

export interface Story {
  readonly issue: number
  readonly title: string
  readonly risk: "low" | "medium" | "high"
  readonly surfaces: readonly ("ui" | "security")[]
  readonly scope: string
  readonly why: string
  readonly requirements: readonly string[]
  readonly criteria: readonly string[]
  readonly files: readonly string[]
  readonly outOfScope: string
  readonly assumption: string
}

const surfacesLine = (s: Story) => (s.surfaces.length === 0 ? "none" : s.surfaces.join(", "))

const SURFACE_NAME: Record<string, string> = { ui: "UI", security: "security" }

/** "a UI surface", "UI and security surfaces": the surfaces as a reader would say them. */
function surfacesPhrase(s: Story): string {
  const names = s.surfaces.map((surface) => SURFACE_NAME[surface] ?? surface)
  return names.length === 1 ? `a ${names.join("")} surface` : `${names.join(" and ")} surfaces`
}
const list = (items: readonly string[], numbered = true) =>
  items.map((v, i) => (numbered ? `${i + 1}. ${v}` : `- ${v}`)).join("\n")

export function intakeAccept(s: Story, rescoped = false): string {
  return `DECISION: ACCEPT
RISK: ${s.risk}
SURFACES: ${surfacesLine(s)}
RESCOPED: ${rescoped ? "yes" : "no"}

## Summary
- Accepted as a ${s.risk}-risk change${s.surfaces.length ? ` with ${surfacesPhrase(s)}` : ""}
- ${s.scope.split(". ")[0]}
- Fits in one pull request against the Focus app
- Out of scope: ${lowerFirst(s.outOfScope)}

## Scope
${s.scope}

## Why
${s.why}
`
}

/** Lowercases only the first letter, so acronyms such as UI keep their case. */
function lowerFirst(text: string): string {
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`
}

export function spec(s: Story): string {
  return `# ${s.title}

> Issue #${s.issue}: ${s.title}

## Summary
- ${s.requirements[0] ?? s.title}
- ${s.criteria.length} verifiable acceptance criteria
- Touches ${s.files.length} file${s.files.length === 1 ? "" : "s"}
- Out of scope: ${lowerFirst(s.outOfScope)}

## Requirements
${list(s.requirements)}

## Acceptance criteria
${list(s.criteria)}

## Files
${list(
  s.files.map((f) => `\`${f}\``),
  false,
)}

## Out of scope
- ${s.outOfScope}

## Assumptions
- ${s.assumption}
`
}

export function build(
  s: Story,
  round: number,
  log: readonly string[],
  status: "READY" | "BLOCKED" = "READY",
): string {
  const checked = status === "READY"
  return `STATUS: ${status}

# Build: ${s.title}

## Summary
- ${checked ? "Implemented the spec with tests" : "Blocked before making the change"}
- Round ${round}: ${log.at(-1) ?? "first build"}
- ${checked ? "checks.sh passes locally" : "A human decision is needed"}

## Changes
${list(
  s.files.map((f) => `\`${f}\``),
  false,
)}

## Acceptance criteria
${s.criteria.map((c, i) => `${i + 1}. [${checked ? "x" : " "}] ${c}: ${checked ? "verified by a unit test" : "not started"}.`).join("\n")}

## Validation
- \`bash factory/checks.sh\`: ${checked ? "exit 0" : "not run"}.

## Log
${log.map((l, i) => `- Round ${i + 1}: ${l}`).join("\n")}
${status === "BLOCKED" ? "\n## Blocked\nThe change needs a decision only a human can make.\n" : ""}`
}

export function checks(
  result: "PASS" | "FAIL",
  sha: string,
  tail: string,
  seconds: number,
): string {
  return `GATE: ${result}
COMMIT: ${sha}

## Summary
- checks.sh ${result === "PASS" ? "passed" : "failed"} in ${seconds}s
- Protected paths: none changed
- Commit ${sha.slice(0, 7)}

## Protected paths
None changed.

## Log
\`\`\`
${tail}
\`\`\`
`
}

export interface ReviewNotes {
  readonly verdict: "PASS" | "CHANGES"
  readonly summary: readonly string[]
  /** `path:line`: problem and fix, one per line. None when the reviewer found nothing. */
  readonly findings?: readonly string[]
  /** Non-blocking observations. */
  readonly notes?: readonly string[]
}

export function review(r: ReviewNotes): string {
  return `VERDICT: ${r.verdict}

## Summary
${list(r.summary, false)}

## Findings
${r.findings?.length ? list(r.findings) : "None."}

## Notes
${r.notes?.length ? list(r.notes) : "None."}
`
}

/** What the approver hands a person when it escalates. */
export interface Escalation {
  /** One sentence: why policy sends this to a person. */
  readonly reason: string
  /** The concrete question the person answers. */
  readonly question: string
}

export function decision(
  kind: "APPROVE" | "ESCALATE",
  s: Story,
  why: string,
  escalation?: Escalation,
): string {
  const verb = kind === "APPROVE" ? "Approved" : "Escalated"
  return `${kind}

## Summary
- ${verb} “${s.title}”
- Gate passed and every routed review passed
- ${s.criteria.length} of ${s.criteria.length} acceptance criteria met
- ${escalation ? escalation.reason : "Touches nothing sensitive"}

## Why
${why}

## Acceptance criteria
${s.criteria.map((c, i) => `${i + 1}. Met — ${c}`).join("\n")}
${
  escalation
    ? `
## For the human
**Why a person:** ${escalation.reason}

**Question:** ${escalation.question}

**Your options**
- Approve: mark the pull request ready and merge it on GitHub.
- Ask for changes: comment \`/factory feedback <what to change>\` on the issue.
- Reject: comment \`/factory reject <reason>\` on the issue.
`
    : ""
}`
}
