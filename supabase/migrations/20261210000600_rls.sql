-- Row Level Security on every table. The browser (anon / authenticated) can only read the
-- public dashboard data; every write goes through the server, which connects as the owner.

alter table public.repositories enable row level security;
alter table public.jobs enable row level security;
alter table public.agent_runs enable row level security;
alter table public.artifacts enable row level security;
alter table public.job_events enable row level security;
alter table public.outbox enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.factory_settings enable row level security;
alter table public.demo_requests enable row level security;
alter table public.allowed_transitions enable row level security;

-- Start every API role from zero (default privileges vary by project settings), then grant.
revoke all on table
  public.repositories, public.jobs, public.agent_runs, public.artifacts, public.job_events,
  public.outbox, public.webhook_deliveries, public.factory_settings, public.demo_requests,
  public.allowed_transitions
from anon, authenticated, service_role;
revoke all on sequence public.job_events_id_seq from anon, authenticated, service_role;

-- Public dashboard data: read-only, every row (it is a public factory).
grant select on table public.jobs, public.agent_runs, public.artifacts, public.job_events
  to anon, authenticated;

drop policy if exists "public read" on public.jobs;
create policy "public read" on public.jobs for select to anon, authenticated using (true);

drop policy if exists "public read" on public.agent_runs;
create policy "public read" on public.agent_runs for select to anon, authenticated using (true);

drop policy if exists "public read" on public.artifacts;
create policy "public read" on public.artifacts for select to anon, authenticated using (true);

drop policy if exists "public read" on public.job_events;
create policy "public read" on public.job_events for select to anon, authenticated using (true);

-- public_job_detail joins repositories for owner/name only.
grant select (id, owner, name) on table public.repositories to anon, authenticated;
drop policy if exists "public read" on public.repositories;
create policy "public read" on public.repositories for select to anon, authenticated using (true);

-- Views are read-only by nature; grant select only.
revoke all on public.public_job_cards, public.public_job_detail, public.public_metrics
  from anon, authenticated, service_role;
grant select on public.public_job_cards, public.public_job_detail, public.public_metrics
  to anon, authenticated;

-- outbox, webhook_deliveries, factory_settings, demo_requests and allowed_transitions keep RLS
-- enabled with no policy for anon/authenticated: no access at all.

-- service_role (the secret key) gets explicit, least-privilege grants: projects created with
-- "Grant API access to new tables automatically" off give it nothing by default.
-- See https://supabase.com/docs/guides/api/securing-your-api#grant-access-explicitly
grant select, insert, update, delete on table
  public.repositories, public.jobs, public.agent_runs, public.artifacts, public.outbox,
  public.webhook_deliveries, public.demo_requests
to service_role;
grant select, update on table public.factory_settings to service_role;
-- Append-only history and the generated graph: no update or delete for anyone.
grant select, insert on table public.job_events to service_role;
grant select on table public.allowed_transitions to service_role;
grant usage, select on sequence public.job_events_id_seq to service_role;
grant select on public.public_job_cards, public.public_job_detail, public.public_metrics
  to service_role;

-- Only the server's privileged role may call the transition RPC.
revoke execute on function public.transition_job(uuid, public.job_stage, text, jsonb, integer, integer)
  from anon, authenticated;
grant execute on function public.transition_job(uuid, public.job_stage, text, jsonb, integer, integer)
  to service_role;
