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
const list = (items: readonly string[], numbered = true) =>
  items.map((v, i) => (numbered ? `${i + 1}. ${v}` : `- ${v}`)).join("\n")

export function intakeAccept(s: Story, rescoped = false): string {
  return `DECISION: ACCEPT
RISK: ${s.risk}
SURFACES: ${surfacesLine(s)}
RESCOPED: ${rescoped ? "yes" : "no"}

## Summary
- Accepted as a ${s.risk}-risk change${s.surfaces.length ? ` with ${surfacesLine(s)} surface` : ""}
- ${s.scope.split(". ")[0]}
- Fits in one pull request against the Focus app
- ${s.outOfScope}

## Scope
${s.scope}

## Why
${s.why}
`
}

export function spec(s: Story): string {
  return `# ${s.title}

> Issue #${s.issue}: ${s.title}

## Summary
- ${s.requirements[0] ?? s.title}
- ${s.criteria.length} verifiable acceptance criteria
- Touches ${s.files.length} file${s.files.length === 1 ? "" : "s"}
- Out of scope: ${s.outOfScope.toLowerCase()}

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

export function review(
  verdict: "PASS" | "CHANGES",
  summary: readonly string[],
  finding?: string,
): string {
  return `VERDICT: ${verdict}

## Summary
${list(summary, false)}

## Findings
${finding ?? "None."}

## Notes
${verdict === "PASS" ? "1. Nothing blocking." : "None."}
`
}

export function decision(
  kind: "APPROVE" | "ESCALATE",
  s: Story,
  why: string,
  question?: string,
): string {
  return `${kind}

## Summary
- ${kind === "APPROVE" ? "Approved" : "Escalated"}: ${s.title.toLowerCase()}
- Gate passed and every routed review passed
- ${s.criteria.length} of ${s.criteria.length} acceptance criteria met
- ${kind === "APPROVE" ? "Touches nothing sensitive" : "Needs a human decision"}

## Why
${why}

## Acceptance criteria
${s.criteria.map((c, i) => `${i + 1}. Met — ${c}`).join("\n")}
${question ? `\n## For the human\n${question}\n` : ""}`
}
