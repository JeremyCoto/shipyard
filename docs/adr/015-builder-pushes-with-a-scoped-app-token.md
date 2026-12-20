# ADR-015: The builder pushes with a scoped, short-lived App token

- Status: accepted
- Amends: [ADR-007](007-control-plane-opens-pull-requests.md)
- Date: 2026-12-20
- Deciders: Jeremy Coto

## Context and problem statement

The builder pushed its branch with the workflow's own `GITHUB_TOKEN` (ADR-007). GitHub documents that "when a workflow using `GITHUB_TOKEN` creates or updates a pull request, the resulting `pull_request` event creates workflow runs in an approval-required state" ([Triggering a workflow](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)). The first push was fine, because the PR is opened afterwards by the App. Every later round (after a gate failure, a review asking for changes or a person's feedback) updated the PR with `GITHUB_TOKEN`, so the target repository's required CI never ran and branch protection blocked the merge. A live job (#17, PR #20) found it.

The agent step also ran with that write credential in its checkout, so a prompt-injected agent could have pushed whatever it liked to any branch the token could reach.

## Decision

- **The agent holds no write credential.** The builder job runs with `contents: read`, and every checkout uses `persist-credentials: false`. The agent commits; it cannot push.
- **A separate `push` step pushes.** It calls `POST /api/runner/agent-runs/{id}/push-token` with the run's OIDC token. The control plane grants a token only to a builder run that is running, bound to that same Actions run, and in the job's current round, and only for the job's `factory/*` branch.
- **The token is an App installation token limited to `contents: write` on the one target repository**, minted per request and expiring within the hour ([installation access tokens](https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app)). It never appears in arguments or logs: it is masked with `::add-mask::`, reaches git through `GIT_CONFIG_*` environment variables for one command, and is scrubbed from any error.
- **The push refuses a tampered checkout.** The agent step can write `.git/config`, so before asking for a token the step refuses to run when the local config sets anything that could redirect the push or run a program (`url.*`, `credential.*`, `http.*`, `include*`, push URLs, hooks, fsmonitor and similar). Hooks are also disabled on the command line.

## Alternatives considered

- **Re-run the target's CI from the control plane** (`workflow_dispatch`): no credential on the runner, but it couples the factory to each repository's CI file and job names.
- **Stop requiring the target's CI**: `shipyard/gate` runs the same checks on the exact head, but a person's PR would then merge without CI.
- **Keep `GITHUB_TOKEN` and approve the waiting runs through the API**: that approval exists for fork pull requests; using it here would be undocumented behavior.

## Consequences

- Every round's push triggers the target's CI like a person's push would, and the merge is never blocked by an approval prompt.
- A runner credential now exists, but it is narrower than before: one repository, contents only, one hour, and kept out of the agent's reach. The agent itself went from `contents: write` to none.
- The control plane mints one token per build run; tokens are not cached.
