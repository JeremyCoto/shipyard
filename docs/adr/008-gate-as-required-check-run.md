# ADR-008: The gate is a required check run

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

The gate result must be visible on the PR and must block merging, including manual merges by a human who might skip a failing gate.

## Decision

The control plane publishes the gate result as a check run named `shipyard/gate` on the head SHA. Branch protection on the playground's `main` requires it. The gate runs the base branch's `checks.sh` (checked out separately) against the job's tree and fails if any `protected_paths` changed relative to `origin/<base>`.

## Alternatives considered

- **Commit statuses**: older API, less detail.
- **Trusting the agent's own test run**: the builder runs checks as a nudge; only the gate decides.

## Consequences

- Humans and the factory are held to the same bar.
- A branch cannot modify the checks it is judged by.
