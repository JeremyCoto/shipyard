# ADR-005: Signed, idempotent webhooks

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

GitHub signs webhook payloads with HMAC-SHA256 (`X-Hub-Signature-256`) and retries or lets users redeliver them, identified by `X-GitHub-Delivery`. GitHub expects a response quickly or marks the delivery failed.

## Decision

The webhook route reads the raw body, verifies the signature with a constant-time comparison (401 on mismatch), then inserts the delivery id into `webhook_deliveries` (unique). A duplicate returns 200 without side effects. Handlers only perform a state transition and enqueue outbox rows, so the response stays well under two seconds.

## Alternatives considered

- **Trust payloads without verifying**: unacceptable.
- **Dedupe on payload content**: fragile; the delivery id is the documented key.

## Consequences

- Redeliveries from the App settings page are safe to use during operations.
- The deliveries table also powers the operator's 'recent deliveries' view and rate limiting.
