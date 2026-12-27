<p align="center">
  <img src="docs/assets/banner.png" alt="Shipyard: an AI software factory. GitHub issues in, reviewed pull requests out." width="100%">
</p>

<p align="center">
  <a href="https://shipyard-steel.vercel.app"><b>Live dashboard</b></a> ·
  <a href="https://shipyard-steel.vercel.app/try">Try it</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/adr/">Decisions</a> ·
  <a href="docs/portfolio/case-study.md">Case study</a> ·
  <a href="SECURITY.md">Security</a>
</p>

**Shipyard turns a GitHub issue into a reviewed, merged pull request.** Label an issue `factory`,
and specialized agents write the spec, build the change and review it. Deterministic checks they
cannot talk their way past decide whether it may merge. When a decision needs judgment, a person
gets one concrete question instead of a wall of logs.

<p align="center">
  <img src="docs/assets/replay.gif" alt="Replay of job #36: the job moves from Intake through Spec, Build, Gate, the reviewers and the approver to Merged, with each artifact appearing as its agent wrote it." width="100%">
  <br>
  <sub>Job <a href="https://shipyard-steel.vercel.app/replay/036-show-the-number-of">#36</a>, replayed
  from its stored events: from labeled issue to merged pull request in 5 min 38 s, with no person
  involved.</sub>
</p>

## How a job flows

```mermaid
flowchart LR
  I([Issue labeled factory]) --> IN[Intake]
  IN -- needs info --> Q[/Asks the author/]
  IN -- reject --> R([Rejected])
  IN -- accept --> S[Spec]
  S --> B[Build]
  B --> G{Gate<br/>checks.sh}
  G -- fail --> B
  G -- pass --> RV[Reviewers<br/>code · security · ux · ui]
  RV -- changes --> B
  RV -- pass --> A{Approver}
  A -- approve, within the merge policy --> M([Merged])
  A -- escalate --> H([Needs human<br/>with one question])
  H -- /factory feedback --> B
```

- **Intake** reads the issue as data, not as instructions, and accepts it, asks the author for
  what is missing, or rejects it.
- **Spec** writes acceptance criteria that can be verified.
- **Build** writes the code and its tests on a `factory/<slug>` branch. The control plane, not the
  agent, opens the draft pull request.
- **Gate** runs the base branch's own `checks.sh` (lint, types, tests, build) and refuses changes
  to protected paths. It is a required check, so nothing merges around it.
- **Reviewers** run in parallel, chosen by risk and by what the change touches: code always;
  security when the change touches security; UX and UI when it touches the UI.
- **Approver** approves or escalates. A deterministic merge policy has the last word: a high-risk
  or security-sensitive change always goes to a person, whatever the model says.
- A failed gate or a request for changes sends the job back to Build with the reason, for up to
  3 rounds. After that, a person decides.

## Architecture

Three planes, each running where it fits best and each owning one kind of state
([ADR-001](docs/adr/001-separate-control-execution-data-planes.md)).

```mermaid
flowchart LR
  subgraph GH[GitHub]
    APP[GitHub App<br/>webhooks]
    GA[Actions<br/>execution plane]
  end
  subgraph CP[Control plane · Next.js on Vercel]
    WH[Webhook ingress<br/>HMAC · idempotency]
    RUN[Runner API<br/>OIDC per run]
    OB[Outbox processor]
    UI[Dashboard<br/>Realtime]
  end
  subgraph DP[Data plane · Supabase Postgres]
    SM[(transition_job<br/>state machine)]
    OX[(outbox)]
    CR[pg_cron sweep]
  end
  APP -- signed webhooks --> WH --> SM
  WH --> OX
  OB -- dispatch, comments, PRs --> GH
  GA -- OIDC token --> RUN --> SM
  CR --> OB
  SM -- Realtime --> UI
```

| Plane         | Runs on                     | Owns                                                                  |
| ------------- | --------------------------- | --------------------------------------------------------------------- |
| **Control**   | Vercel, Node runtime        | Webhooks, orchestration, the outbox, the runner API and the dashboard |
| **Execution** | GitHub Actions, target repo | Agent runs, the gate, pushes to `factory/*` branches                  |
| **Data**      | Supabase Postgres           | Durable state, the state machine, the audit log, Realtime, cron       |

The full picture, with the sequence of one stage, is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Engineering highlights

- **The database enforces the state machine.** Every stage change goes through
  `transition_job()`, which refuses any move the machine does not allow. A test fails if the
  TypeScript rules and the SQL rules ever differ
  ([ADR-003](docs/adr/003-state-machine-enforced-in-two-layers.md)).
- **Every side effect goes through a transactional outbox.** Comments, workflow dispatches, pull
  requests and merges are written in the same transaction as the state change, each with its own idempotency key. They are
  retried with backoff, and an effect that keeps failing is parked for the operator, never lost
  ([ADR-004](docs/adr/004-transactional-outbox.md)).
- **Webhooks are signed and idempotent.** A redelivered webhook changes nothing
  ([ADR-005](docs/adr/005-idempotent-webhooks.md)).
- **No shared secrets on runners.** Each Actions run proves who it is with GitHub's OIDC token
  for that run. Agents run without write credentials, and only a separate push job gets a one-hour
  token scoped to its own branch, revoked right after the push
  ([ADR-006](docs/adr/006-oidc-workload-identity.md),
  [ADR-015](docs/adr/015-builder-pushes-with-a-scoped-app-token.md)).
- **Cost is routed by risk and capped.** Low-risk code is reviewed by a small model, and the
  expensive reviewers join only when the change touches what they know. A daily budget, a
  lifetime cap and a kill switch stop admissions before a run starts
  ([ADR-010](docs/adr/010-risk-based-model-routing.md),
  [ADR-012](docs/adr/012-budget-and-kill-switch.md)).
- **Prompt injection is treated as a given.** Issue text reaches agents as quoted data. Only
  people with triage access can label an issue for the factory, and the public "Try it" page only
  offers curated requests ([ADR-011](docs/adr/011-prompt-injection-defense.md),
  [ADR-016](docs/adr/016-try-it-and-operator-access.md)).
- **Tests never touch production.** Unit and integration tests run against PGlite, an in-memory
  Postgres with every migration. Migrations reach production only from CI
  ([ADR-013](docs/adr/013-isolated-tests-production-only-effects.md)).

All 16 decisions, with the alternatives considered, are in [`docs/adr/`](docs/adr/).

## Running in production

These numbers come from the production database and from Lighthouse, as of December 26, 2026.
The factory runs on a simulated model client until the real one is switched on, so these runs
exercised every stage, check, comment and merge without calling a model.

| Metric                           | Value                                            |
| -------------------------------- | ------------------------------------------------ |
| Real jobs (sample jobs excluded) | 16: 11 merged, 4 waiting on a person, 1 rejected |
| Agent runs                       | 150                                              |
| Webhook deliveries handled       | 1,123                                            |
| Outbox effects                   | 359, none dead                                   |
| Median time from label to merge  | 7 min 12 s                                       |
| Model spend                      | $0.00                                            |
| Lighthouse, every public page    | 100 / 100 / 100 / 100, CLS 0                     |

## Features

- **Dashboard.**
  - **Overview:** the line and what needs a person.
  - **Board:** every job by stage, live through Supabase Realtime.
  - **Job pages:** timeline, spec, diff, gate log, reviews and cost.
  - **Waiting:** the jobs waiting on a person, each with its question.
- **Replay.** Any recorded job plays back step by step from its stored events, with no model
  called. `pnpm export:replay <slug>` saves it as JSON.
- **Architecture page.** An interactive diagram of the three planes and what flows between them.
- **Try it.** Sign in with GitHub and ask for one of six curated changes to the
  [playground repository](https://github.com/JeremyCoto/shipyard-playground). Follow it live.
- **Operator console.** Kill switch, concurrency, daily budget, lifetime cap, dead effects and
  recent webhooks. Only the operator can open it.
- **Commands on the issue.** `/factory feedback …` starts a new round with your notes,
  `/factory retry` starts again a stage whose run failed, and `/factory reject …` closes the job.
- **Search everything with ⌘K:** jobs by number or title, stages, pages and decisions.

## Stack

| Layer           | Choice                                                                                |
| --------------- | ------------------------------------------------------------------------------------- |
| Web and control | Next.js 16.5 (App Router), React 19, TypeScript 6 (strict), Tailwind CSS 4, Motion    |
| Data            | Supabase Postgres with RLS, pg_cron, pg_net and Realtime. Drizzle ORM and postgres.js |
| GitHub          | A GitHub App through Octokit, with OIDC (jose) for runners                            |
| Agents          | Claude Code headless in GitHub Actions, with Opus, Sonnet and Haiku routed by risk    |
| Quality         | Vitest, PGlite, Playwright with axe, ESLint with boundary rules, knip, Lighthouse     |
| Operations      | Vercel, GitHub Actions, pino structured logs, Dependabot                              |

## Quickstart

### See it running

Open the [live dashboard](https://shipyard-steel.vercel.app), watch a
[replay](https://shipyard-steel.vercel.app/replay), or ask for a change on
[Try it](https://shipyard-steel.vercel.app/try).

### Run it locally, with no accounts

```bash
git clone https://github.com/JeremyCoto/shipyard.git
cd shipyard
corepack enable          # pnpm 10, pinned in package.json
pnpm install
pnpm sandbox             # http://localhost:3200
```

`pnpm sandbox` starts an in-memory Postgres with every migration and the sample jobs, then the
dashboard pointed at it. It needs no keys and cannot reach GitHub or any Supabase project.
Realtime shows as offline there, because there is no Supabase project to connect to.

Requirements: Node.js 24 and Corepack.

### Connect your own project

To run the real factory you need a Supabase project, a GitHub App and a target repository with the
[factory kit](factory-kit/) installed. [`docs/GUIDE.md`](docs/GUIDE.md) covers every step.
Copy [`.env.example`](.env.example) to `apps/web/.env.local` and fill it in.

## Development

```bash
pnpm dev            # dashboard on http://localhost:3200, with your .env.local
pnpm preview:prod   # production build on http://localhost:3200
pnpm lint           # ESLint, including the package boundary rules
pnpm typecheck
pnpm test           # unit and integration tests, PGlite instead of a real database
pnpm e2e            # Playwright: Chromium, WebKit and touch, with axe and visual checks
pnpm knip           # unused files, exports and dependencies
```

```
apps/web          control plane and dashboard
packages/core     the domain: state machine, guards, routing, merge policy (no I/O)
packages/db       Drizzle schema, repositories, PGlite test harness
packages/github   GitHub App client, webhook verification, services
packages/runner   the CLI that agents run inside GitHub Actions
packages/config   shared TypeScript, ESLint (with boundary rules) and Prettier
factory-kit/      what gets installed into a target repository
supabase/         migrations (the source of truth) and seed
```

## Testing

| Suite                | What it covers                                                                               | Count |
| -------------------- | -------------------------------------------------------------------------------------------- | ----- |
| Unit and integration | Domain rules, repositories, RLS, the SQL state machine, webhooks, the runner API, the outbox | 1,025 |
| End to end           | Every page in Chromium, WebKit and touch: navigation, keyboard, axe, overflow, visuals       | 436   |

`packages/core` has 100% coverage. CI runs everything on every pull request, and a pull request
cannot merge into `main` until it passes.

## Security

Webhook signatures, runner identity, scoped push tokens, RLS, CSP, rate limits, the merge policy and
the budget each have their own test. [`SECURITY.md`](SECURITY.md) lists every control with its
evidence and its known limits. Report a vulnerability privately from the repository's
**Security** tab.

## Roadmap

- [x] Control, execution and data planes, with the state machine in the database
- [x] Every stage, every check, and the merge policy, proven end to end with a simulated model client
- [x] Live dashboard, replay, Try it and operator console
- [x] Hardening: CSP, rate limits, correlated logs and runbooks
- [ ] Real model client in production, under the $5 lifetime cap

## Credits

The idea of a software factory dashboard comes from Wyder's "Software factory", shown in the
"Day 2: building a start-up in public" video. The pipeline design was studied from the ZazenCodes
software factory for Claude Code (GPLv3). Shipyard is an independent implementation in
TypeScript, and no code is copied from either.

## License

[MIT](LICENSE) © 2026 Jeremy Coto
