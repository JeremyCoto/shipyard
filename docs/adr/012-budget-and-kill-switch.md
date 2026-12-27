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

**Amendment (2026-12-26): each run gets a share, so the caps are ceilings.** Spend is recorded only when a run finishes, so runs in flight together could otherwise carry it past a cap by up to 1 USD each. The control plane now sends every model run a budget in its context: what is left under the lifetime cap and under today's budget, divided by `concurrency`, never above 1 USD a run, rounded down to the cent (`runBudgetUsd` in `@shipyard/core`). The runner passes it to Claude Code as `--max-budget-usd` and refuses to call a model when the share is under one cent. Even if every slot starts at the same moment, the runs in flight cannot spend more than is left. A runner older than this change gets no share and keeps the 1 USD ceiling.

## Alternatives considered

- **Provider-side spend limits only**: coarse, and they fail jobs mid-flight instead of queueing them.
- **No limits**: unacceptable for a public service.

## Consequences

- Spend is bounded and visible on the operator page.
- Under the daily budget, jobs already running finish and only new work waits. Under the lifetime cap, a running job also stops before its next model call.
