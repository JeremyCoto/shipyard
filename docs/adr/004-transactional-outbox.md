# ADR-004: Transactional outbox for every side effect

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

A transition has external effects: dispatching a workflow, commenting, labeling, opening a PR, publishing a check run, merging. If we call GitHub inside the database transaction and the transaction rolls back, the effect already happened; if we call it after commit and the function dies, the effect is lost.

## Decision

Every transition writes its effects as rows in `outbox` in the same transaction, each with a unique `idempotency_key`. After commit, the request schedules processing with Next.js `after()`. A sweeper (`pg_cron` + `pg_net` calling `/api/internal/sweep` every minute) picks up anything left `pending`. Processing claims rows with `FOR UPDATE SKIP LOCKED`, retries with exponential backoff and jitter, and moves a row to `dead` after 5 attempts, sending the job to `needs_human`. GitHub calls are themselves idempotent where possible (comments carry a hidden marker and are edited, not duplicated).

## Alternatives considered

- **Fire-and-forget after commit**: loses effects on crashes.
- **A queue service (SQS, Vercel Queues)**: works, but the outbox gives atomicity with the state change without a second system.

## Consequences

- No lost or duplicated effects; the outbox doubles as an audit trail.
- Effects are eventually consistent — usually within a second via `after()`, at worst one sweep interval.
