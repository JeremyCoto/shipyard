# ADR-007: The control plane opens PRs with the App identity

- Status: accepted
- Amended by: [ADR-015](015-builder-pushes-with-a-scoped-app-token.md), on how the builder pushes
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Events created with the workflow's `GITHUB_TOKEN` do not trigger other workflows, so a PR opened from the runner would not start the playground's CI or Vercel preview checks. The runner should also hold as little privilege as possible.

## Decision

The builder only pushes its `factory/<slug>` branch (`contents: write` for that job only). After the build artifact arrives, the control plane opens the draft PR `Closes #n` through the GitHub App installation token via an outbox effect (`open_pr_if_missing`).

## Alternatives considered

- **Open the PR from the runner with `GITHUB_TOKEN`**: no downstream workflows.
- **A personal access token on the runner**: over-privileged and tied to a person.

## Consequences

- CI and preview deployments run on every factory PR.
- PR authorship shows the App, making factory work easy to filter.
