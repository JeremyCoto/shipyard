# Architecture

Shipyard is an AI software factory. It takes GitHub issues labeled `factory` through
**Intake → Spec → Build → Gate → Reviewers → Approver → Merge or Needs human**.
Deterministic code verifies the work, specialized agents judge it, and a real-time
dashboard shows every step.

> Status: living document. Each phase updates the parts it builds.
> Decisions are recorded as ADRs in [`docs/adr/`](adr/).

## 1. Three planes

```mermaid
flowchart TB
  subgraph GH["GitHub"]
    PG["shipyard-playground<br/>issues · PRs · branch protection"]
    APP["GitHub App 'Shipyard Factory'<br/>webhooks · installation tokens"]
    GA["GitHub Actions<br/>factory.yml (execution plane)"]
  end
  subgraph CP["Control plane · Next.js on Vercel"]
    WH["/api/webhooks/github<br/>HMAC → idempotency → handler → tx → outbox"]
    RN["/api/runner/*<br/>OIDC → job context · artifact submit"]
    SW["/api/internal/sweep<br/>outbox · stuck runs · queue"]
    CORE["@shipyard/core<br/>state machine · guards · routing · contracts"]
    UI["Dashboard<br/>RSC + Supabase Realtime"]
  end
  subgraph DP["Data plane · Supabase Postgres"]
    T["jobs · agent_runs · artifacts · job_events · outbox<br/>webhook_deliveries · allowed_transitions · factory_settings"]
    RPC["transition_job() rejects illegal moves"]
    CRON["pg_cron + pg_net → sweep"]
  end
  APP -- signed webhooks --> WH
  WH --> CORE
  RN --> CORE
  CORE -- Drizzle + postgres.js --> T
  SW -- workflow_dispatch --> GA
  GA -- OIDC JWT per run --> RN
  T -- Realtime (anon, RLS) --> UI
  CRON --> SW
```

| Plane         | Runs on                           | Owns                                                                           |
| ------------- | --------------------------------- | ------------------------------------------------------------------------------ |
| **Control**   | Vercel (Node runtime)             | Webhook ingress, orchestration, outbox processing, runner API, dashboard       |
| **Execution** | GitHub Actions in the target repo | Checkout, Claude Code headless runs, `checks.sh`, pushing `factory/*` branches |
| **Data**      | Supabase Postgres                 | Durable state, transition enforcement, audit log, Realtime fan-out, cron       |

Why split it this way: [ADR-001](adr/001-separate-control-execution-data-planes.md).

## 2. Packages

```
apps/web          control plane + dashboard (depends on everything)
packages/core     pure domain: no Node APIs, no DB, no network — only zod
packages/db       Drizzle schema (pulled), client, repositories      → core
packages/github   App client, signature verification, services       → core
packages/runner   CLI bundled into factory/runner.mjs for Actions     → core
packages/config   shared tsconfig, ESLint (with boundary rules), Prettier
factory-kit/      what gets installed into the target repository
supabase/         migrations (source of truth), seed
```

Dependency rules are enforced by ESLint (`no-restricted-imports` per package and a
custom `shipyard/no-server-in-client` rule) and covered by tests in
`packages/config/test/boundaries.test.ts`. Every module under `apps/web/src/server/`
imports `server-only`, so a Client Component that imports one fails the build.

## 3. A job's life

```
issue labeled "factory" (by someone with triage/write)
  → signed webhook → job created (queued → intake)
  → INTAKE  ACCEPT (maybe re-scoped) | NEEDS-INFO (asks, waits) | REJECT (explains, unlabels)
  → ROUTE   (code) reviewers + models from risk and surfaces
  → SPEC    spec.md with verifiable acceptance criteria
  → BUILD   code + tests on factory/<slug>; control plane opens a draft PR "Closes #n"
  → GATE    checks.sh (base branch copy) + protected paths
            FAIL → back to BUILD with the log (new round)
  → REVIEW  in parallel: code always; ux + ui on ui surface; security on security surface
            any CHANGES → back to BUILD (new round)
  → APPROVE APPROVE → update-branch → GATE (merge mode) → merge via API → merged
            ESCALATE → PR ready + factory:needs-human + a concrete question
  → max 3 rounds, then needs_human
  → human: merge (→ merged) · "/factory feedback …" (→ new round) · "/factory reject …" (→ rejected)
```

## 4. Sequence of one stage (build)

```mermaid
sequenceDiagram
  autonumber
  participant DB as Postgres
  participant CP as Control plane
  participant GH as GitHub API
  participant GA as Actions run
  participant UI as Dashboard
  CP->>DB: tx: spec → build, insert agent_run, outbox dispatch_workflow
  CP->>GH: (after commit) POST workflows/factory.yml/dispatches
  GH-->>GA: start run (job_id, agent_run_id, role, round)
  GA->>CP: GET /api/runner/jobs/{id}/context (OIDC JWT)
  CP-->>GA: issue (quoted), prior artifacts, config, role prompt
  GA->>GA: Claude Code headless → commit + push factory/<slug>
  GA->>CP: POST /api/runner/agent-runs/{id}/complete (artifact, usage, cost, sha)
  CP->>DB: tx FOR UPDATE: validate contract, save artifact, close run, build → gate, outbox open_pr + dispatch gate
  DB-->>UI: Realtime changes
```

**Failure handling.** A `workflow_run.completed` webhook with `failure`, `cancelled`
or `timed_out` marks the agent run failed. It is re-dispatched **once**; a second
failure moves the job to `needs_human` with reason `infra`. The sweeper fails any
agent run still `running` past its role timeout.

## 5. Decisions

| ADR                                                                | Decision                                                              |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| [001](adr/001-separate-control-execution-data-planes.md)           | Separate control, execution and data planes                           |
| [002](adr/002-claude-code-headless-in-github-actions.md)           | Agents run as Claude Code headless inside GitHub Actions              |
| [003](adr/003-state-machine-enforced-in-two-layers.md)             | State machine as source of truth, enforced in TypeScript and Postgres |
| [004](adr/004-transactional-outbox.md)                             | Transactional outbox for every side effect                            |
| [005](adr/005-idempotent-webhooks.md)                              | Signed, idempotent webhooks                                           |
| [006](adr/006-oidc-workload-identity.md)                           | OIDC workload identity for runners                                    |
| [007](adr/007-control-plane-opens-pull-requests.md)                | The control plane opens PRs with the App identity                     |
| [008](adr/008-gate-as-required-check-run.md)                       | The gate is a required check run                                      |
| [009](adr/009-drizzle-for-writes-supabase-js-for-auth-realtime.md) | Drizzle + postgres.js for writes; supabase-js for Auth and Realtime   |
| [010](adr/010-risk-based-model-routing.md)                         | Risk-based routing to control cost                                    |
| [011](adr/011-prompt-injection-defense.md)                         | Prompt-injection defense                                              |
| [012](adr/012-budget-and-kill-switch.md)                           | Daily budget, concurrency cap and kill switch                         |
