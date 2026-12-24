import type { ArtifactKind } from "@shipyard/core"

/** Each artifact by the name people know it by. */
export const ARTIFACT_LABEL: Record<ArtifactKind, string> = {
  intake: "Intake decision",
  spec: "Spec",
  build: "Build report",
  checks: "Gate checks",
  merge_checks: "Merge checks",
  review_code: "Code review",
  review_security: "Security review",
  review_ux: "UX review",
  review_ui: "UI review",
  decision: "Approver decision",
  feedback: "Human feedback",
  rejection: "Rejection",
}
