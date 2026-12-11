# ADR-001: Separate control, execution and data planes

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Shipyard must run builds, tests and coding agents for minutes at a time, receive GitHub webhooks within seconds, keep transactional state, and serve a public real-time dashboard. Vercel functions have execution-time limits and no persistent workspace with git and a full toolchain. GitHub Actions has a complete Linux environment (node, git, pnpm) and is free for public repositories, but it cannot receive webhooks or host a dashboard.

## Decision

Split the system into three planes:

- **Control plane** — Next.js on Vercel: webhook ingress, orchestration, outbox processing, the runner API and the dashboard.
- **Execution plane** — GitHub Actions in the target repository (`factory.yml`), dispatched per agent run.
- **Data plane** — Supabase Postgres: durable state, transition enforcement, audit log, Realtime and cron.

## Alternatives considered

- **Everything on Vercel** (agents inside functions): rejected — time limits, no git workspace, cost.
- **A long-running worker (Fly.io, Railway, a VM)**: works, but adds an always-on service to pay for, secure and operate; Actions gives isolation per run for free.
- **Local Claude Code session (the reference design)**: simplest, but the factory stops when the laptop does and nobody can watch it.

## Consequences

- Each plane scales and fails independently; a Vercel incident does not lose state, an Actions outage only pauses execution.
- Cross-plane calls need authentication (App tokens one way, OIDC the other — ADR-006) and idempotency (ADR-004/005).
- Latency of a stage includes Actions queueing (typically seconds to a minute).
