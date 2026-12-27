# Case study: Shipyard, an AI software factory

**Role:** sole designer and engineer · **Stack:** Next.js 16, TypeScript, Supabase Postgres,
GitHub App and Actions, Claude Code · **Live:** [shipyard-steel.vercel.app](https://shipyard-steel.vercel.app)

## The problem

Coding agents can write a change. The hard part is everything around the change: deciding
whether the request is safe to take, checking the result with something the agent cannot argue
with, keeping cost bounded, and knowing at any moment what the system did and why. Most agent
demos skip that part. Shipyard is about it.

The goal was a factory that takes a GitHub issue and returns a merged pull request when the
change is safe, or one concrete question to a person when it is not. It also had to hold up as a
real system: restartable, observable, and safe to leave open to the public.

## Constraints I set

- **No trust in the agent's word.** A model can approve, but only deterministic checks can let a
  change merge.
- **No shared secrets on runners.** Agents run inside GitHub Actions, where a leaked token is the
  most likely way in.
- **Nothing lost, nothing done twice.** Webhooks are redelivered, functions are cold-started,
  runs time out. The state has to survive all of it.
- **A hard cost ceiling.** Free tiers everywhere, and a $5 lifetime cap on model spend.
- **Public, but not abusable.** Anyone can watch, and anyone with a GitHub account can ask for a
  change, without being able to steer an agent with free text.

## The design

**Three planes** ([ADR-001](../adr/001-separate-control-execution-data-planes.md)):

- **Control plane:** a Next.js app on Vercel that receives webhooks, orchestrates jobs and serves
  the dashboard.
- **Execution plane:** GitHub Actions in the target repository, where the agents run.
- **Data plane:** Supabase Postgres, which holds every piece of state.

Each plane owns one kind of work, and each can fail without corrupting the others.

**The database is the referee.** A job's stage only changes through `transition_job()`, a
Postgres function that refuses any move the state machine does not allow. The same machine
exists in TypeScript for the application, and a test fails if the two ever disagree
([ADR-003](../adr/003-state-machine-enforced-in-two-layers.md)). That gives the system one
property I care about most: however a request crashes, it cannot leave a job in an impossible
state.

**Effects are data before they are actions.** A comment, a workflow dispatch, a pull request or
a merge is first written to an outbox table, in the same transaction as the state change that
caused it, with its own idempotency key. A processor claims rows with `FOR UPDATE SKIP LOCKED`
and retries them with backoff. A sweeper, run every minute by `pg_cron`, picks up anything a cold
function left behind. An effect that keeps failing is parked for the operator instead of being
lost ([ADR-004](../adr/004-transactional-outbox.md)).

**Identity instead of secrets.** Every Actions run calls the control plane with GitHub's OIDC
token for that very run. It is verified against GitHub's keys, the repository, the workflow file,
the branch and the run the control plane itself dispatched
([ADR-006](../adr/006-oidc-workload-identity.md)). Agents never hold a write credential.

**Cost follows risk.** Intake classifies risk and the surfaces a change touches:

- A low-risk change is reviewed by a small model.
- Security and UX reviewers join only when the change touches what they know.
- A daily budget and the lifetime cap are checked before a run is admitted, not after it is
  spent.

([ADR-010](../adr/010-risk-based-model-routing.md),
[ADR-012](../adr/012-budget-and-kill-switch.md))

**The model never has the last word.** Two things sit after the approver:

- A deterministic merge policy: high-risk or security-sensitive changes always go to a person.
- A gate that is a required check on the target repository: the repository's own `checks.sh`
  (lint, types, tests, build), plus a refusal to touch protected paths.

([ADR-008](../adr/008-gate-as-required-check-run.md),
[ADR-014](../adr/014-deterministic-merge-policy.md))

## Problems the live runs found

Every scenario was run live in production against a real repository: auto-merge, a UI change,
a failing gate, a reviewer asking for changes, an escalation, and three jobs competing for two
slots. Each problem below was fixed together with a test that fails without the fix.

1. **CI stopped running after the second round.** The builder pushed with the workflow's
   `GITHUB_TOKEN`, and GitHub leaves runs triggered that way waiting for approval, so the
   repository's required CI never started.
   - The fix: a GitHub App token, minted per push, limited to that repository's contents, used
     only to push its own `factory/` branch and revoked right after.
   - Reviewing that fix exposed a worse problem: the token would have lived on the same machine as
     the agent. The push moved to a separate job on a fresh machine, behind its own environment,
     which receives only a git bundle
     ([ADR-015](../adr/015-builder-pushes-with-a-scoped-app-token.md)).
2. **Two jobs ready at the same moment raced to merge.** The second one fell behind `main` and
   GitHub refused it. Now the control plane updates the branch, runs the gate again on the
   result, and merges exactly the commit that gate passed.
3. **Previews were never recorded.** Vercel names the commit in `deployment.ref`, not the
   branch. Jobs are now matched by commit too.
4. **A GitHub delivery id is larger than `Number.MAX_SAFE_INTEGER`.** The verification tooling
   rounded it, so redelivering that webhook returned 404. It now reads delivery ids as text.
5. **Hardening for the public found its own bugs.**
   - The CSP's `upgrade-insecure-requests` made WebKit load local assets over https. It is now
     sent only over https.
   - A validation library probed `eval` under the CSP, and Lighthouse noticed although the console
     did not. The navigation test now fails on any CSP issue Chromium reports.
   - With the database unreachable, a sidebar query took down every page. The shell now degrades
     and each page explains the outage.

## Results

These numbers come from production, as of December 2026. The runs use the simulated model
client: every stage, check, comment and merge is real, and no model is called.

|                                        |                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------ |
| Real jobs                              | 16: 11 merged on their own, 4 waiting on a person, 1 rejected            |
| Agent runs · webhooks · outbox effects | 150 · 1,123 · 359, none dead                                             |
| Median label-to-merge time             | 7 min 12 s                                                               |
| Model spend                            | $0.00                                                                    |
| Tests                                  | 1,025 unit and integration, 436 end to end in Chromium, WebKit and touch |
| `packages/core` coverage               | 100%                                                                     |
| Lighthouse                             | 100 in all four categories on every public page, CLS 0                   |

## What I would do next

- **Switch on the real model client** under the $5 cap, and compare its verdicts with the
  simulated runs scenario by scenario.
- **Grade agents on their history.** Every artifact is stored, so the system can measure how often
  a reviewer's CHANGES were later confirmed by the gate or by a person.
- **Run the factory on more repositories.** The kit is already separate from the control plane.
  What is missing is onboarding: installing the App, the workflow and `checks.sh` from the
  dashboard.

## What it taught me

- **Agents are the easy part to add and the hard part to trust.** The value of Shipyard is
  everything that surrounds a model call: the state machine, the outbox, identity and the gate.
- **Live runs find bugs that unit tests cannot.** Unit tests prove the logic; only a real
  repository with a real Actions run showed the GitHub token rule, the merge race and the Vercel
  `deployment.ref`.
- **Write the decision down while it is fresh.** Sixteen ADRs record each choice with the options
  rejected, which made every later change faster to reason about.
