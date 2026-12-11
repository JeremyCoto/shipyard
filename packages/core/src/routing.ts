import type { FactoryConfig, ModelId } from "./config"
import { REVIEWER_KINDS, type ReviewerKind } from "./roles"
import type { RiskLevel, Surface } from "./risk"

/** Reviewers chosen for a job and the model each one runs on. */
export interface Routing {
  /** Reviewer kind → model, in canonical order (code, security, ux, ui). */
  readonly reviewers: Partial<Record<ReviewerKind, ModelId>>
}

/**
 * Picks reviewers and their models from risk and surfaces (section 8.4).
 * The risk row comes first; surface reviewers add to it and override a kind they share.
 */
export function route(
  risk: RiskLevel,
  surfaces: readonly Surface[],
  config: FactoryConfig,
): Routing {
  const merged: Partial<Record<ReviewerKind, ModelId>> = { ...config.routing[risk] }
  for (const surface of surfaces) Object.assign(merged, config.surface_reviewers[surface])

  const reviewers: Partial<Record<ReviewerKind, ModelId>> = {}
  for (const kind of REVIEWER_KINDS) {
    const model = merged[kind]
    if (model !== undefined) reviewers[kind] = model
  }
  return { reviewers }
}

/** Reviewer kinds of a routing, in canonical order. */
export function routedKinds(routing: Routing): ReviewerKind[] {
  return REVIEWER_KINDS.filter((k) => routing.reviewers[k] !== undefined)
}
