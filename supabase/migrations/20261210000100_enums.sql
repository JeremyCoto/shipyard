-- Domain enums. Values mirror @shipyard/core; packages/db tests assert parity.

do $$ begin
  create type public.job_stage as enum (
    'queued', 'intake', 'needs_info', 'spec', 'build', 'gate',
    'review', 'approve', 'merging', 'needs_human', 'merged', 'rejected'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.risk_level as enum ('low', 'medium', 'high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.agent_role as enum (
    'intake', 'spec_writer', 'builder', 'gate',
    'reviewer_code', 'reviewer_security', 'reviewer_ux', 'reviewer_ui', 'approver'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.run_status as enum ('queued', 'running', 'succeeded', 'failed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.artifact_kind as enum (
    'intake', 'spec', 'build', 'checks', 'merge_checks',
    'review_code', 'review_security', 'review_ux', 'review_ui',
    'decision', 'feedback', 'rejection'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.outbox_status as enum ('pending', 'processing', 'done', 'failed', 'dead');
exception when duplicate_object then null; end $$;
