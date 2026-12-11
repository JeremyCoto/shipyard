-- Core tables. Writes happen only from the control plane (service role / direct connection).

create table if not exists public.repositories (
  id uuid primary key default gen_random_uuid(),
  github_repo_id bigint not null unique,
  owner text not null,
  name text not null,
  installation_id bigint not null,
  default_branch text not null default 'main',
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[0-9]{3,}(-[a-z0-9]+)*$'),
  repository_id uuid not null references public.repositories (id) on delete restrict,
  issue_number integer not null check (issue_number > 0),
  issue_title text not null,
  issue_url text not null,
  issue_author text not null,
  stage public.job_stage not null default 'queued',
  risk public.risk_level,
  surfaces text[] not null default '{}' check (surfaces <@ array['ui', 'security']::text[]),
  rescoped boolean not null default false,
  round integer not null default 1 check (round >= 1),
  max_rounds integer not null default 3 check (max_rounds >= 1),
  branch text,
  pr_number integer,
  pr_url text,
  head_sha text check (head_sha is null or head_sha ~ '^[0-9a-f]{7,40}$'),
  preview_url text,
  routed_reviewers jsonb not null default '{}'::jsonb,
  cost_usd numeric(12, 6) not null default 0 check (cost_usd >= 0),
  is_sample boolean not null default false,
  queued_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_round_within_max check (round <= max_rounds)
);

-- One live job per issue; finished jobs keep their history.
create unique index if not exists jobs_one_live_per_issue
  on public.jobs (repository_id, issue_number)
  where stage not in ('merged', 'rejected');
create index if not exists jobs_stage_idx on public.jobs (stage);
create index if not exists jobs_updated_at_idx on public.jobs (updated_at desc);

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  round integer not null check (round >= 1),
  role public.agent_role not null,
  model text,
  status public.run_status not null default 'queued',
  verdict text,
  attempt integer not null default 1 check (attempt >= 1),
  github_run_id bigint,
  github_run_url text,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  cost_usd numeric(12, 6) not null default 0 check (cost_usd >= 0),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists agent_runs_job_idx on public.agent_runs (job_id, round);
create index if not exists agent_runs_status_idx on public.agent_runs (status) where status in ('queued', 'running');
create index if not exists agent_runs_finished_idx on public.agent_runs (finished_at);

create table if not exists public.artifacts (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  round integer not null check (round >= 1),
  kind public.artifact_kind not null,
  content_md text not null,
  header jsonb not null default '{}'::jsonb,
  summary text[] not null default '{}',
  agent_run_id uuid references public.agent_runs (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (job_id, round, kind)
);

create table if not exists public.job_events (
  id bigserial primary key,
  -- Restrict: the audit log outlives nothing, so jobs with history cannot be deleted.
  job_id uuid not null references public.jobs (id) on delete restrict,
  type text not null,
  from_stage public.job_stage,
  to_stage public.job_stage,
  actor text not null check (actor ~ '^(system|github|agent:[a-z_]+|human:[A-Za-z0-9-]+)$'),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists job_events_job_idx on public.job_events (job_id, id);

create table if not exists public.outbox (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs (id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  idempotency_key text not null unique,
  status public.outbox_status not null default 'pending',
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists outbox_due_idx on public.outbox (next_attempt_at) where status in ('pending', 'failed');

create table if not exists public.webhook_deliveries (
  delivery_id text primary key,
  event text not null,
  action text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  status text not null default 'received' check (status in ('received', 'processed', 'ignored', 'failed')),
  error text
);
create index if not exists webhook_deliveries_received_idx on public.webhook_deliveries (received_at desc);

create table if not exists public.factory_settings (
  id boolean primary key default true check (id),
  paused boolean not null default false,
  concurrency integer not null default 2 check (concurrency between 1 and 20),
  daily_budget_usd numeric(10, 2) not null default 10 check (daily_budget_usd > 0),
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.factory_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  github_login text not null,
  template_id text not null,
  issue_number integer,
  job_id uuid references public.jobs (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists demo_requests_user_idx on public.demo_requests (user_id, created_at desc);
create index if not exists demo_requests_created_idx on public.demo_requests (created_at desc);

-- updated_at maintenance.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists jobs_touch_updated_at on public.jobs;
create trigger jobs_touch_updated_at before update on public.jobs
  for each row execute function public.touch_updated_at();

drop trigger if exists factory_settings_touch_updated_at on public.factory_settings;
create trigger factory_settings_touch_updated_at before update on public.factory_settings
  for each row execute function public.touch_updated_at();

-- job_events is an append-only audit log.
create or replace function public.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end;
$$;

drop trigger if exists job_events_append_only on public.job_events;
create trigger job_events_append_only before update or delete on public.job_events
  for each row execute function public.forbid_mutation();

drop trigger if exists job_events_no_truncate on public.job_events;
create trigger job_events_no_truncate before truncate on public.job_events
  for each statement execute function public.forbid_mutation();
