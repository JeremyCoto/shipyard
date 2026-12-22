/**
 * The GitHub environment of the only workflow job that may push a builder's branch (ADR-015).
 * Its OIDC token carries this name in the `environment` claim; the builder's own job, where the
 * agent runs, carries none, so the control plane can tell the two apart.
 */
export const PUSH_ENVIRONMENT = "shipyard-push"
