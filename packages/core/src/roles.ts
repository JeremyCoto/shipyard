/** Reviewer kinds as written in config and artifacts. */
export const REVIEWER_KINDS = ["code", "security", "ux", "ui"] as const
/** One of {@link REVIEWER_KINDS}. */
export type ReviewerKind = (typeof REVIEWER_KINDS)[number]

/** Every role that performs an agent run (gate is a script, but it is dispatched the same way). */
export const AGENT_ROLES = [
  "intake",
  "spec_writer",
  "builder",
  "gate",
  "reviewer_code",
  "reviewer_security",
  "reviewer_ux",
  "reviewer_ui",
  "approver",
] as const
/** One of {@link AGENT_ROLES}. */
export type AgentRole = (typeof AGENT_ROLES)[number]

/** Agent role of a reviewer. */
export type ReviewerRole = `reviewer_${ReviewerKind}`

/** Maps a reviewer kind to its agent role. */
export function reviewerRole(kind: ReviewerKind): ReviewerRole {
  return `reviewer_${kind}`
}

/** Type guard for untrusted input. */
export function isAgentRole(value: unknown): value is AgentRole {
  return typeof value === "string" && (AGENT_ROLES as readonly string[]).includes(value)
}
