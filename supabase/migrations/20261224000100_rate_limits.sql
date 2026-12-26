-- Fixed-window rate limits for the public endpoints (search, sign-in, /try, webhooks). Counters
-- live in Postgres so every serverless instance shares them. Keys are hashed by the app: no raw
-- IP address is ever stored.
create table if not exists public.rate_limits (
  key text not null check (char_length(key) between 1 and 200),
  window_start timestamptz not null,
  hits integer not null default 1 check (hits > 0),
  primary key (key, window_start)
);

create index if not exists rate_limits_window_idx on public.rate_limits (window_start);

-- Private: only the server's own database role (DATABASE_URL) reads or writes it, not even the
-- secret API key.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated, service_role;

-- Counts one hit for `p_key` in the current window and says whether it is within `p_limit`.
-- One statement, so concurrent hits are counted exactly once each.
create or replace function public.hit_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language sql
volatile
set search_path = ''
as $$
  insert into public.rate_limits as r (key, window_start, hits)
  values (
    p_key,
    to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds),
    1
  )
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits <= p_limit;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated, service_role;

-- Old windows are worthless; the sweeper calls this.
create or replace function public.prune_rate_limits() returns integer
language sql
volatile
set search_path = ''
as $$
  with gone as (
    delete from public.rate_limits where window_start < now() - interval '1 day' returning 1
  )
  select count(*)::integer from gone;
$$;

revoke all on function public.prune_rate_limits() from public, anon, authenticated, service_role;
