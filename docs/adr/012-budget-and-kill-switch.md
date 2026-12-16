# ADR-012: Spending caps, concurrency cap and kill switch

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Agent runs cost real money and a public entry point can be abused. The operator needs an immediate way to stop new work.

## Decision

`factory_settings` (single row) holds `paused`, `concurrency` and `daily_budget_usd`. Before `queued → intake`, the orchestrator checks that the factory is not paused, that running jobs are below `concurrency` and that today's spend (sum of `agent_runs.cost_usd`) is below the budget. Otherwise the job stays `queued` and the sweeper retries later. `/try` adds per-user (1 per 24 h) and global daily limits.

**Amendment (2026-12-17): a lifetime cap.** `factory_settings.total_budget_usd` caps what real jobs may spend in total, and it never resets; it starts at 5 USD. It is checked in two places:

- at admission: no queued job enters intake once real runs have cost the cap in total;
- before every model dispatch: the run is cancelled with `spend_cap` before its workflow starts, the issue gets a comment and the `factory:needs-human` label, and the job waits in its stage for an operator to raise the cap and comment `/factory retry`. The gate runs scripts and is never held.

Spend is recorded when a run finishes, so runs already started when the cap is crossed can overshoot it by at most their own cost. Sample jobs never count.

## Alternatives considered

- **Provider-side spend limits only**: coarse, and they fail jobs mid-flight instead of queueing them.
- **No limits**: unacceptable for a public service.

## Consequences

- Spend is bounded and visible on the operator page.
- Under the daily budget, jobs already running finish and only new work waits. Under the lifetime cap, a running job also stops before its next model call.
