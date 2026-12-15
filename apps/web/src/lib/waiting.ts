import type { Stage } from "@shipyard/core"

/** What a paused job is waiting for: a decision on its pull request, or an answer from its author. */
export type WaitingKind = "decision" | "info"

export interface WaitingAsk {
  kind: WaitingKind
  /** Why the factory stopped, in one sentence. */
  reason: string
  /** The concrete question for the person, when the factory asked one. */
  question: string | null
}

export interface WaitingOption {
  label: string
  how: string
}

export const WAITING_LABEL: Record<WaitingKind, string> = {
  decision: "Needs a decision",
  info: "Needs info from the author",
}

/** What the person can do next, as the factory understands it. */
export const WAITING_OPTIONS: Record<WaitingKind, readonly WaitingOption[]> = {
  decision: [
    { label: "Approve", how: "Mark the pull request ready and merge it on GitHub." },
    { label: "Ask for changes", how: "Comment `/factory feedback <what to change>` on the issue." },
    { label: "Reject", how: "Comment `/factory reject <reason>` on the issue." },
  ],
  info: [
    { label: "Answer", how: "Reply on the issue; intake reads the answer and runs again." },
    { label: "Drop it", how: "Close the issue and the job is rejected." },
  ],
}

interface ArtifactText {
  kind: string
  content: string
}

const FALLBACK_REASON: Record<WaitingKind, string> = {
  decision: "The factory stopped and handed this job to a person.",
  info: "Intake needs more detail before it can decide.",
}

/** The text of one `## heading` section, or null when the artifact has none. */
export function sectionOf(markdown: string, heading: string): string | null {
  const lines = markdown.split("\n")
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`)
  if (start === -1) return null
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.startsWith("## "))
  const body = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim()
  return body === "" ? null : body
}

/** The text after a bold `**Label:**` prefix, on its own line. */
function labelled(text: string, label: string): string | null {
  const prefix = `**${label}:**`
  const line = text.split("\n").find((l) => l.trim().startsWith(prefix))
  const value = line?.trim().slice(prefix.length).trim() ?? ""
  return value === "" ? null : value
}

function firstSentence(text: string | null): string | null {
  if (!text) return null
  const paragraph = text.split("\n\n")[0]?.replace(/\s+/g, " ").trim() ?? ""
  const match = /^.+?[.!?](?=\s|$)/.exec(paragraph)
  return match ? match[0] : paragraph || null
}

function firstListItem(text: string | null): string | null {
  const line = text?.split("\n").find((l) => /^(\d+\.|-)\s+\S/.test(l.trim()))
  return line ? line.trim().replace(/^(\d+\.|-)\s+/, "") : null
}

function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`
}

/**
 * Why a job waits on a person and what it asks, read from the artifact that paused it: the
 * approver's escalation, a blocked build, or intake's questions. Null for jobs that do not wait.
 */
export function waitingAsk(stage: Stage, artifacts: readonly ArtifactText[]): WaitingAsk | null {
  const latest = (kind: string) => artifacts.findLast((a) => a.kind === kind)?.content ?? null

  if (stage === "needs_info") {
    const intake = latest("intake")
    return {
      kind: "info",
      reason: firstSentence(intake && sectionOf(intake, "Why")) ?? FALLBACK_REASON.info,
      question: firstListItem(intake && sectionOf(intake, "Questions")),
    }
  }
  if (stage !== "needs_human") return null

  const decision = latest("decision")
  const forHuman = decision?.startsWith("ESCALATE") ? sectionOf(decision, "For the human") : null
  if (forHuman) {
    const reason = labelled(forHuman, "Why a person")
    return {
      kind: "decision",
      reason: reason
        ? sentence(reason)
        : (firstSentence(sectionOf(decision ?? "", "Why")) ?? FALLBACK_REASON.decision),
      question: labelled(forHuman, "Question") ?? firstSentence(forHuman),
    }
  }
  const blocked = latest("build")
  const why = blocked ? firstSentence(sectionOf(blocked, "Blocked")) : null
  return { kind: "decision", reason: why ?? FALLBACK_REASON.decision, question: null }
}
