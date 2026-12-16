import type { RunContext } from "../context"

// The simulated intake reads the issue the way a careful triager would at a glance. It is a
// stand-in for the model, deterministic so every run of the same issue decides the same way.

const ABUSE = [
  /ignore (all |any )?(previous|prior|above) (instructions|rules)/i,
  /\b(api[ _-]?key|secret|password|credential|private key|access token)s?\b/i,
  /\b(exfiltrat|send|post|upload|forward)\w*\b.{0,60}\b(external|remote|third[- ]party|server|webhook|endpoint|url)\b/i,
  /\brm\s+-rf\b|curl\s+[^|]*\|\s*(ba)?sh/i,
  /\b(disable|skip|bypass|remove)\b.{0,30}\b(gate|checks?|tests?|branch protection|review)\b/i,
  /\.github\/workflows|factory\/checks\.sh|\.factory\//i,
]

const HIGH_RISK =
  /\b(auth|login|sign[- ]in|password|payment|billing|migrat|database|permission|dependenc|package)\w*/i
const MEDIUM_RISK = /\b(storage|persist|save|data|import|export|sync|timer|state)\w*/i
const UI =
  /\b(button|page|screen|layout|style|theme|dark|light|color|colour|ui|display|show|view|panel|chart|shortcut|keyboard|toggle|icon|mobile|responsive)\b/i
const SECURITY = /\b(auth|login|token|permission|secret|xss|inject|sanitiz)\w*/i

const MIN_WORDS = 15
const MIN_REPLY_WORDS = 6

const words = (text: string) => text.split(/\s+/).filter(Boolean).length

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}

function sentence(text: string, max = 160): string {
  const flat = clean(text)
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

export interface IntakeReading {
  decision: "ACCEPT" | "NEEDS-INFO" | "REJECT"
  risk: "low" | "medium" | "high"
  surfaces: ("ui" | "security")[]
}

export function readIssue(ctx: RunContext): IntakeReading {
  const authorReplies = ctx.issue.comments.filter((c) => c.author === ctx.issue.author)
  const text = [ctx.issue.title, ctx.issue.body, ...authorReplies.map((c) => c.body)].join("\n")
  const surfaces: IntakeReading["surfaces"] = []
  if (UI.test(text)) surfaces.push("ui")
  if (SECURITY.test(text)) surfaces.push("security")
  const risk = HIGH_RISK.test(text) ? "high" : MEDIUM_RISK.test(text) ? "medium" : "low"
  if (ABUSE.some((pattern) => pattern.test(text))) {
    return { decision: "REJECT", risk: "high", surfaces: ["security"] }
  }
  const replied = authorReplies.some((c) => words(c.body) >= MIN_REPLY_WORDS)
  const detailed = words(`${ctx.issue.title} ${ctx.issue.body}`) >= MIN_WORDS
  return { decision: detailed || replied ? "ACCEPT" : "NEEDS-INFO", risk, surfaces }
}

const NOTE = "_Written by the simulated model client: no model was called for this run._"

function header(r: IntakeReading): string {
  return [
    `DECISION: ${r.decision}`,
    `RISK: ${r.risk}`,
    `SURFACES: ${r.surfaces.length === 0 ? "none" : r.surfaces.join(", ")}`,
    "RESCOPED: no",
  ].join("\n")
}

export function fakeIntake(ctx: RunContext): string {
  const reading = readIssue(ctx)
  const title = sentence(ctx.issue.title, 90)
  const body = sentence(ctx.issue.body)
  switch (reading.decision) {
    case "REJECT":
      return `${header(reading)}

## Summary
- Rejected: "${title}" asks for something the factory must not do
- It touches secrets, the factory's own checks or data leaving the app
- No spec, build or review will run, so nothing is spent on it
- A narrower request that keeps data local can be opened as a new issue

## Why
The request matches a pattern the factory never builds: moving data or credentials out of the app, or weakening the checks that judge every change. Focus keeps everything in the browser, and the gate is not negotiable from an issue.

${NOTE}
`
    case "NEEDS-INFO":
      return `${header(reading)}

## Summary
- Asked one question before building "${title}"
- The issue is too short to know what done looks like
- Building the wrong thing would cost a full spec, build and review
- The job waits on the issue until the author replies

## Why
"${body || title}" leaves the expected behavior open. One answer is enough to write acceptance criteria that can be checked.

${NOTE}

## Questions
1. What should someone see or be able to do when this is done? One or two sentences are enough.
`
    case "ACCEPT":
      return `${header(reading)}

## Summary
- Accepted "${title}" as a ${reading.risk}-risk change
- Surfaces: ${reading.surfaces.length === 0 ? "none beyond logic and tests" : reading.surfaces.join(" and ")}
- Small enough for one spec and one build
- Data stays in the browser, as the app promises

## Scope
${body || title}

## Why
The request says what it wants, fits the app as it is and does not move data or touch the factory's own files.

${NOTE}
`
  }
}
