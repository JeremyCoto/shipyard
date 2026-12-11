# ADR-009: Drizzle + postgres.js for writes; supabase-js for Auth and Realtime

- Status: accepted
- Date: 2026-12-10
- Deciders: Jeremy Coto

## Context and problem statement

Orchestration needs real transactions with row locks (`SELECT … FOR UPDATE`, `SKIP LOCKED`). The supabase-js REST client does not expose multi-statement transactions. The browser needs Realtime and Auth, which supabase-js provides.

## Decision

Server writes use Drizzle ORM over `postgres` (postgres.js) connected through the Supabase pooler in transaction mode, with prepared statements disabled (`prepare: false`) as the pooler requires — verified against the Supabase docs. Migrations are hand-written SQL in `supabase/migrations/` (the source of truth for RLS, functions and triggers); the Drizzle schema is generated with `drizzle-kit pull`. supabase-js is used only in the browser for Auth and Realtime, under RLS with the anon/publishable key.

## Alternatives considered

- **supabase-js everywhere**: no transactions.
- **Prisma**: heavier runtime, weaker fit with hand-written SQL migrations.
- **Drizzle-generated migrations**: cannot express RLS policies, triggers and SECURITY DEFINER functions cleanly.

## Consequences

- SQL is reviewable and portable; types stay in sync via `pull`.
- Two clients to understand, with a clear rule for when to use each.
