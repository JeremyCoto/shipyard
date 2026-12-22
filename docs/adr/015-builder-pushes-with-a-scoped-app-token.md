# ADR-015: The builder pushes with a scoped, short-lived App token

- Status: accepted
- Amends: [ADR-007](007-control-plane-opens-pull-requests.md)
- Date: 2026-12-20
- Deciders: Jeremy Coto

## Context and problem statement

The builder pushed its branch with the workflow's own `GITHUB_TOKEN` (ADR-007). GitHub documents that "when a workflow using `GITHUB_TOKEN` creates or updates a pull request, the resulting `pull_request` event creates workflow runs in an approval-required state" ([Triggering a workflow](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)). The first push was fine, because the PR is opened afterwards by the App. Every later round (after a gate failure, a review asking for changes or a person's feedback) updated the PR with `GITHUB_TOKEN`, so the target repository's required CI never ran and branch protection blocked the merge. A live job (#17, PR #20) found it.

The agent step also ran with that write credential in its checkout, so a prompt-injected agent could have pushed whatever it liked to any branch the token could reach.

## Decision

- **The agent holds no write credential.** Every job runs with `contents: read`, and every checkout uses `persist-credentials: false`. The agent commits; it cannot push.
- **The builder is two jobs.** `builder` runs the agent, then packs only the job's branch into a `git bundle` and uploads it as a run artifact. `builder-push` runs on a fresh machine and never runs the agent's code: it checks out only the trusted base, downloads the bundle, pushes and reports. A first version pushed from a step in the agent's own job; review found that the agent could leave a process behind or rewrite the runner there, and could request the run's OIDC token itself, so the push moved to its own job.
- **Only the push job gets a token.** `builder-push` runs in the `shipyard-push` environment with `deployment: false`, so its OIDC token carries `environment: shipyard-push` ([OIDC claims](https://docs.github.com/en/actions/reference/security/oidc)); the agent's job names none. `POST /api/runner/agent-runs/{id}/push-token` refuses any other caller, and grants a token only to a builder run that is running, bound to that same Actions run and in the job's current round, for the job's `factory/*` branch. The control plane also accepts a succeeded build only from that environment, so the agent's job cannot report a build it never pushed.
- **The token is an App installation token limited to `contents: write` on the one target repository**, minted per request ([installation access tokens](https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app)). It is masked with `::add-mask::`, reaches git through `GIT_CONFIG_*` environment variables for one command and is scrubbed from any error.
- **Only the job's branch is pushed.** The push job creates a fresh repository of its own, refuses a bundle that holds anything but `refs/heads/<job branch>`, fetches that one ref and pushes it to the branch the control plane named, with hooks disabled.
- **The token is revoked as soon as the push ends**, pushed or failed: `DELETE /installation/token` runs in a `finally` ([revoke an installation access token](https://docs.github.com/en/rest/apps/installations#revoke-an-installation-access-token)). If GitHub cannot be reached the step warns, and the token still expires within the hour.
- **GitHub enforces the same limits on its side.** The target's default branch requires a pull request and the required checks, so a push with the token is rejected (`GH006`). A ruleset restricts creating, updating and deleting every branch except the default branch and `factory/**`, with bypass only for repository admins (`GH013`). Both were checked live with a token minted the same way, and the revoked token then answered `401`.

## Alternatives considered

- **Re-run the target's CI from the control plane** (`workflow_dispatch`): no credential on the runner, but it couples the factory to each repository's CI file and job names.
- **Stop requiring the target's CI**: `shipyard/gate` runs the same checks on the exact head, but a person's PR would then merge without CI.
- **Keep `GITHUB_TOKEN` and approve the waiting runs through the API**: that approval exists for fork pull requests; using it here would be undocumented behavior.

## Consequences

- Every round's push triggers the target's CI like a person's push would, and the merge is never blocked by an approval prompt.
- A runner credential exists, narrower than before: one repository, contents only, revoked after one push, and never on a machine where the agent ran. The agent itself went from `contents: write` to none.
- Within `factory/**`, GitHub cannot tell one job's branch from another's; the control plane's grant, the bundle check and the fact that only trusted code holds the token keep a push to its own branch.
- The control plane mints one token per build run; tokens are not cached.
- A build takes a second job (about 15 seconds more) and a one-day artifact.
