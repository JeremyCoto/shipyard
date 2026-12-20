import type { FactoryConfig } from "./config"
import { RISK_LEVELS, type RiskLevel, type Surface } from "./risk"

/** The highest risk a job can carry and still merge without a person, when config leaves it out. */
export const DEFAULT_AUTO_MERGE_MAX_RISK: RiskLevel = "medium"

/** What intake decided about a job: the input the merge policy reads. */
export interface MergeSubject {
  readonly risk: RiskLevel
  readonly surfaces: readonly Surface[]
}

/** Whether a job the approver approved may merge on its own, and why not when it may not. */
export type MergeVerdict =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: "risk" | "security"; readonly why: string }

/** The highest risk that auto-merges under this configuration. */
export function autoMergeMaxRisk(config: Pick<FactoryConfig, "auto_merge">): RiskLevel {
  return config.auto_merge?.max_risk ?? DEFAULT_AUTO_MERGE_MAX_RISK
}

/**
 * The deterministic rule behind every auto-merge: a change on the security surface, or riskier
 * than `maxRisk`, always goes to a person, whatever the approver says.
 */
export function mergeVerdict(subject: MergeSubject, maxRisk: RiskLevel): MergeVerdict {
  if (subject.surfaces.includes("security")) {
    return {
      allowed: false,
      reason: "security",
      why: "It touches security-sensitive code, and policy sends every security change to a person.",
    }
  }
  if (RISK_LEVELS.indexOf(subject.risk) > RISK_LEVELS.indexOf(maxRisk)) {
    return {
      allowed: false,
      reason: "risk",
      why: `Intake rated it ${subject.risk} risk, and policy auto-merges only up to ${maxRisk} risk.`,
    }
  }
  return { allowed: true }
}
