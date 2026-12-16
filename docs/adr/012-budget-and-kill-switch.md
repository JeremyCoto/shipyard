# ADR-012: Daily budget, concurrency cap and kill switch

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Agent runs cost real money and a public entry point can be abused. The operator needs an immediate way to stop new work.

## Decision

`factory_settings` (single row) holds `paused`, `concurrency` and `daily_budget_usd`. Before `queued → intake`, the orchestrator checks that the factory is not paused, that running jobs are below `concurrency` and that today's spend (sum of `agent_runs.cost_usd`) is below the budget. Otherwise the job stays `queued` and the sweeper retries later. `/try` adds per-user (1 per 24 h) and global daily limits.

## Alternatives considered

- **Provider-side spend limits only**: coarse, and they fail jobs mid-flight instead of queueing them.
- **No limits**: unacceptable for a public service.

## Consequences

- Spend is bounded and visible on the operator page.
- Jobs already running finish; only new work waits.
