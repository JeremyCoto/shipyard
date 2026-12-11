# Reference analysis

Shipyard studies two references. Neither is copied: ZazenCodes' implementation is
GPLv3 and Shipyard is MIT, so every line here is original TypeScript. What we take
are ideas and the _shape_ of the artifacts (parseable headers such as `DECISION:`
followed by a `## Summary`), credited in the README.

## 1. ZazenCodes — `software-factory-claude-code-v2`

Read: `README.md`, `DESIGN.md`, `.claude/agents/*.md`, `factory/bin/{job,gate,route}`,
`factory/config.json`, `factory/dashboard.html`, `examples/jobs/*`.

### How it works

- A Claude Code skill (`/factory run`) is the orchestrator. It drains open issues
  labeled `factory`, `concurrency` jobs at a time, each in its own git worktree.
- Eight agent definitions (intake, spec-writer, builder, four reviewers, approver).
  Each reads files, writes exactly one file and replies with one line.
- Three deterministic scripts form the spine: `job` (the only writer of `job.json`,
  with a `TRANSITIONS` table that refuses illegal moves and performs GitHub side
  effects), `gate` (runs `checks.sh` from the main checkout plus a protected-paths
  check) and `route` (risk + surfaces → reviewers and models from `config.json`).
- State is a folder of files per job, local to the machine running the session.
  Cost comes from parsing Claude Code's transcripts (an undocumented format).
- The dashboard is a static HTML file served with `python3 -m http.server`.

### What Shipyard adopts (reimplemented)

| Idea                                                                               | Where it lives in Shipyard                                                                                                   |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Scripts run the line, agents do the judgment                                       | Control plane (code) owns state, gate and merge; agents only write artifacts                                                 |
| Explicit legal transitions with a single writer that refuses illegal moves         | `@shipyard/core` transition table + guards, mirrored in Postgres (`allowed_transitions` + `transition_job`)                  |
| Gate before any reviewer and again before merge; branch cannot edit its own checks | Gate role runs the **base branch's** `checks.sh`; `protected_paths`; check run `shipyard/gate` required by branch protection |
| Risk/surface routing from config                                                   | Pure `route()` in core, driven by `factory/config.json` validated with Zod                                                   |
| One artifact per agent, parseable header + 3–5 bullet `## Summary`                 | Zod parsers per artifact kind; the dashboard renders Summary first                                                           |
| Issue text is data, never instruction                                              | Quoted context package; intake has no shell; curated templates on `/try`                                                     |
| Max rounds, then a human; approver approves only what it would merge               | Guards on `round < max_rounds`; approver prompt + escalation rules                                                           |
| Merge through the PR so branch protection applies                                  | Merge via the GitHub API from the control plane, after update-branch + merge gate                                            |

### What Shipyard improves, and why

| Reference                                     | Shipyard                                                                                     | Why                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Runs inside one local Claude Code session     | Deployed service: control plane on Vercel, execution on GitHub Actions                       | Runs without a laptop; anyone can watch it live              |
| State in local JSON files, guarded by `fcntl` | Postgres with row locks (`SELECT … FOR UPDATE`), append-only `job_events`                    | Transactions, concurrency safety and a full audit log        |
| Side effects run inline in the state script   | Transactional outbox, processed after commit and by a sweeper                                | No lost or duplicated comments, labels, dispatches or merges |
| Polling `gh` from the session                 | Signed, idempotent webhooks (`X-Hub-Signature-256`, `X-GitHub-Delivery`)                     | Event-driven, safe against retries                           |
| `gh` CLI with the user's credentials          | GitHub App installation tokens; Actions authenticate with OIDC                               | Least privilege, no long-lived secret on runners             |
| Cost from undocumented transcripts            | Cost and usage from Claude Code's `--output-format json` result, with a price-table fallback | Documented interface                                         |
| Static dashboard on `localhost`               | Public real-time dashboard (Supabase Realtime), replay mode, architecture page, "Try it"     | Built to be seen                                             |
| Transitions enforced in one script            | Enforced in TypeScript **and** in the database, with a parity test                           | Defense in depth                                             |

### Things we deliberately keep the same

- The four reviewer roles and the default routing table.
- `max_rounds = 3`, labels `factory`, `factory:needs-info`, `factory:needs-human`.
- The approver escalates anything touching auth, money, permissions, migrations,
  CI/deploy, new dependencies or product decisions.

## 2. Wyder — "Day 2: building a start-up in public"

A dark "Software factory" dashboard: a horizontal flow
**Intake → Spec writer → Builder → Gate → Reviewers → Approver → Merge / Needs human**
with a loop arrow from Gate and Reviewers back to Builder, and a kanban below with
one column per stage where _Needs human_ is red. Shipyard's `PipelineDiagram` and
`/board` recreate that experience and add live counts, keyboard access, a vertical
mobile layout, per-round verdict chips and replay.

## 3. Context only

Warp Factories (a public live factory dashboard) and Vercel's "eve Software Factory"
template confirm the pattern: public, real-time visibility is part of the product.
