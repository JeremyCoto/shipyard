# ADR-013: Isolated tests, production-only effects

- Status: accepted
- Date: 2026-12-16
- Deciders: Jeremy Coto

## Context and problem statement

There is one Supabase project, one GitHub App, one playground repository and one production deployment. Tests, pull request checks and preview deployments must never write to that database, receive the App's webhooks or start agents, or a test run could merge code, spend money or corrupt the job history a visitor reads.

## Decision

- **Tests run in memory.** Unit, integration and e2e tests use PGlite (Postgres compiled to WebAssembly) with every migration and the seed applied. No automated test reads `DATABASE_URL` from a developer's `.env.local`; the e2e server is started with an in-memory database URL and a Realtime endpoint that points nowhere.
- **Every pull request runs the whole battery** in GitHub Actions (format, generated files, lint, typecheck, unit with coverage, build, e2e in Chromium and WebKit, knip, audit). `main` is protected: nothing merges without it green.
- **Migrations reach production only from CI.** They are applied to PGlite in every test run and in CI; after `main` is green, a CI job runs `supabase db push --remote=<database url>` with the URL kept in a GitHub secret. Nobody pushes migrations from a laptop.
- **Only production acts.** Webhook, runner and sweep endpoints do work only when `VERCEL_ENV` is `production` (or `SHIPYARD_ACT=1` locally against an in-memory database). Preview deployments render the interface from production's read-only public views and answer side-effect endpoints with 503.
- **Checks against the real project stay out of CI.** `test:remote` and `e2e:live` are opt-in; anything they write is wrapped in a rolled-back transaction or touches only rows marked `is_sample`, which they restore before and after.
- **Every change brings its tests**: unit, e2e and visual baselines as it applies.

## Alternatives considered

- **A second Supabase project for staging**: the cleanest isolation, but a second project to keep migrated and inside plan limits; PGlite gives real Postgres semantics with no project at all.
- **Docker-based local Supabase in CI**: heavier and slower to start than PGlite, and adds services the tests do not use.
- **Letting previews process webhooks with a filter**: one misconfigured filter and a preview merges code; refusing all side effects outside production is simpler to reason about.

## Consequences

- A red test can never leave a trace in production data.
- Features that need Supabase-only services (Realtime, Auth, pg_cron) are tested for their contract in memory and verified against the real project only by the opt-in checks.
- Applying migrations requires a green `main`, which slows emergency fixes by one CI run; that is the intended trade.
