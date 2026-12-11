# ADR-006: OIDC workload identity for runners

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Actions runs must call the control plane (fetch context, submit artifacts). A shared static secret stored in the target repo would be readable by any workflow in that repo and is long-lived.

## Decision

The workflow requests `id-token: write` and obtains a GitHub OIDC token with audience `OIDC_AUDIENCE`. The control plane verifies it against GitHub's JWKS with `jose` and checks `iss`, `aud`, expiry, `repository`, `workflow_ref` and that `run_id` matches the agent run being served. Claim names are verified against GitHub's OIDC documentation before implementation.

## Alternatives considered

- **Shared secret in GitHub Secrets**: simple, but long-lived and not bound to a run.
- **GitHub App installation token sent by the runner**: proves less (any holder can replay it within its lifetime).

## Consequences

- No secret for the control plane travels to runners.
- Tokens are short-lived and scoped to one repository, workflow and run.
