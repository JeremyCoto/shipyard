# Security

## Reporting a vulnerability

Please report security problems privately through GitHub: the repository's **Security** tab →
**Report a vulnerability**. Do not open a public issue.

## What is being protected

Shipyard lets an issue written by a stranger drive agents that can write code into a repository.
The things worth stealing or abusing are the GitHub App's credentials, the model budget, the
repository's main branch and the control plane's database. The design keeps each of them behind
a check that does not depend on an agent behaving well.

## Controls and their evidence

Each control names the code that enforces it and the test that proves it. Tests run in CI on
every pull request; none of them touch production.

### Inbound requests

| Control                                                                                                                                                                    | Where                                                    | Evidence                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Webhooks are verified with HMAC-SHA256 on the raw body before anything is parsed or stored                                                                                 | `apps/web/src/server/control-plane/webhook-endpoint.ts`  | `endpoints.test.ts`: _rejects a bad signature with 401 and records nothing_                                                                                        |
| Webhook bodies over GitHub's 25 MB cap are refused before they are read, and each sender is rate limited                                                                   | same                                                     | _refuses a body over GitHub's size cap before reading it_, _pushes back with 429 past the per-minute limit_                                                        |
| A redelivered webhook changes nothing ([ADR-005](docs/adr/005-idempotent-webhooks.md))                                                                                     | `webhook_deliveries` keyed by delivery id                | _creates the job on a first delivery and changes nothing on a redelivery_                                                                                          |
| Runner calls carry GitHub's OIDC token for that very workflow run; there is no shared secret ([ADR-006](docs/adr/006-oidc-workload-identity.md))                           | `apps/web/src/server/oidc/runner-token.ts`               | `runner-token.test.ts`: rejects other signing keys, other repositories, other workflow files, runs from a feature branch and runs not started by the control plane |
| An agent run is bound to the first Actions run that starts it; any other run is refused                                                                                    | `apps/web/src/server/factory/runner.ts` (`startRun`)     | _runs start → context → complete with the run's OIDC token, and nothing without it_                                                                                |
| The internal sweep endpoint compares its secret in constant time                                                                                                           | `apps/web/src/server/control-plane/sweep-endpoint.ts`    | _compares the secret in constant time and refuses a wrong one_                                                                                                     |
| Search, sign-in, the auth callback and replay export are rate limited per visitor; addresses are stored only as HMAC keys, and production never falls back to a public key | `apps/web/src/server/rate-limit.ts`, `rate_limits` table | `rate-limit.test.ts` (_refuses a public key in production_), `rate-limits.test.ts`                                                                                 |

### Code and credentials

| Control                                                                                                                                                                                                                                                                                 | Where                                                                                        | Evidence                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agents run without any write credential. Only a separate push job gets a one-hour App token, limited to `contents: write` on the target repository, for its own `factory/` branch, and revoked right after the push ([ADR-015](docs/adr/015-builder-pushes-with-a-scoped-app-token.md)) | `grantPush` in `runner.ts`, `factory-kit/.github/workflows/factory.yml`                      | _hands a push token only to the push job of the running builder of this Actions run_                                                                                                                                                                      |
| Nothing merges without the deterministic gate as a required check, and high-risk or security changes always go to a person ([ADR-008](docs/adr/008-gate-as-required-check-run.md), [ADR-014](docs/adr/014-deterministic-merge-policy.md))                                               | `packages/core/src/merge-policy.ts`, branch protection on the target                         | `merge-policy.test.ts`, `flow.test.ts`: _hands an approved high-risk change to a person instead of merging it_                                                                                                                                            |
| Issue text reaches agents as quoted data, never as instructions; only people with triage access can label an issue for the factory ([ADR-011](docs/adr/011-prompt-injection-defense.md))                                                                                                | `webhooks.ts` (`queueIssue`), role prompts                                                   | `flow.test.ts`: _refuses the label from a user without triage access_                                                                                                                                                                                     |
| Public visitors can only open curated requests, one per account a day, with a daily total                                                                                                                                                                                               | `apps/web/src/server/try/service.ts` ([ADR-016](docs/adr/016-try-it-and-operator-access.md)) | `service.test.ts`: _rejects anything that is not a curated template_, _blocks a second attempt from the same account for 24 hours_, _lets only one of two simultaneous clicks through_                                                                    |
| Spending stops at a daily budget and a lifetime cap, and a kill switch stops all admissions ([ADR-012](docs/adr/012-budget-and-kill-switch.md))                                                                                                                                         | `admission.ts`, `settings`                                                                   | `budget.test.ts`                                                                                                                                                                                                                                          |
| Secrets live only in Vercel, GitHub Secrets and the local `.env.local` (git-ignored); the browser gets only the Supabase URL and publishable key                                                                                                                                        | `apps/web/src/server/env.ts` (validated at startup)                                          | `gitleaks git` over the whole history: no leaks. Secrets are read only in `server/env.ts`, and every module under `src/server` imports `server-only`, so browser code that reached for one would fail the build (`server-only.test.ts` keeps it that way) |

### Data

| Control                                                                                                                                                                       | Where                                               | Evidence                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Row Level Security is on for every table; the public roles read only the dashboard views, and every server grant is explicit                                                  | `supabase/migrations/`                              | `rls-suite.ts`, run against PGlite in CI and against the real project with `pnpm --filter @shipyard/db test:remote`                                      |
| Every stage change goes through `transition_job()`, which refuses any move the state machine does not allow ([ADR-003](docs/adr/003-state-machine-enforced-in-two-layers.md)) | `public.transition_job`                             | `transition-suite.ts`; a test fails if the TypeScript and SQL rules differ                                                                               |
| The operator console checks the GitHub account id (not the editable login or user metadata) on the page and in every server action                                            | `apps/web/src/server/auth/operator.ts`, `viewer.ts` | `operator.test.ts`, `viewer.test.ts`, `operator/__tests__/actions.test.ts`: _refuse signed_out, denied and unavailable callers before touching anything_ |
| Pages send only what they show: the replay player gets seven run fields, not whole rows                                                                                       | `apps/web/src/lib/replay.ts` (`toReplayRuns`)       | `replay-export.test.ts`                                                                                                                                  |

### The browser

| Control                                                                                                                                                                                      | Where                                              | Evidence                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| A Content-Security-Policy with a fresh nonce per request: scripts run only with it (`'strict-dynamic'`), connections go only to this origin and the Supabase project, no framing, no plugins | `apps/web/src/lib/csp.ts`, `apps/web/src/proxy.ts` | `csp.test.ts`; the e2e suite runs under it, and its navigation tour clicks through every page and fails on any console error |
| HSTS (two years), `nosniff`, `X-Frame-Options: DENY`, a strict referrer policy, a Permissions-Policy that turns off camera, microphone, geolocation and payment, and COOP                    | `apps/web/next.config.ts`                          | response headers in production                                                                                               |

### The repository

| Control                                                                                                                 | Where                                   | Evidence                               |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------- |
| Dependencies are pinned, installed from the frozen lockfile, and watched weekly by Dependabot with a seven-day cooldown | `.github/dependabot.yml`                | `pnpm audit`: no known vulnerabilities |
| Every commit on a pull request must be authored by the owner, with no co-author line                                    | `.github/workflows/ci.yml` (Authorship) | required check on `main`               |
| Workflows run with read-only tokens unless a job needs more, and the keep-alive job has none at all                     | `permissions:` in each workflow         | —                                      |

## Known limits

- **Styles allow `'unsafe-inline'`.** Server-rendered style attributes (the board grid, motion)
  cannot carry a nonce. Styles cannot run code, and scripts stay nonce-only.
- **Rate limits fail open.** If the database cannot count a request, the request goes through and
  an error is logged, so an outage of the counter never locks real visitors out.
- **Client addresses come from Vercel.** The limiter trusts `x-forwarded-for`, which Vercel
  overwrites with the real client address; behind another proxy it would need its own setting.
- **The model can still be wrong.** The gate, the reviewers and the merge policy limit what a
  wrong change can do, but a low-risk change that passes every check merges on its own. That is
  the point of the factory, and it is why the playground, not a real product, is its target.
