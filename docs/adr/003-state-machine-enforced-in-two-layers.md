# ADR-003: State machine as source of truth, enforced in two layers

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

A job's stage drives everything: which agent runs, which side effects fire, what the dashboard shows. Concurrent webhooks and runner callbacks can race. A bug in one code path must not be able to move a job along an illegal edge (for example `intake → merged` without review).

## Decision

The transition graph and its guards live in `@shipyard/core` — pure TypeScript with 100% line and branch coverage plus property-based tests. The same graph is generated (`pnpm gen:transitions`) into the `allowed_transitions` table, and the `transition_job()` RPC locks the row and rejects any edge not in that table. A CI test fails if the TypeScript graph and the SQL migration differ. Guards that need evidence (artifacts, verdicts, rounds) are evaluated in TypeScript inside the same transaction.

## Alternatives considered

- **TypeScript only**: one forgotten code path or manual SQL update can corrupt state.
- **Postgres only (guards in PL/pgSQL)**: hard to test and to share with the UI.
- **A workflow engine (Temporal, Inngest)**: powerful, but another service and less transparent for a portfolio audit.

## Consequences

- Illegal moves are impossible even for an operator with SQL access who uses the RPC.
- Two representations must stay in sync — solved by generation plus a parity test.
