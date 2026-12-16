-- The table behind /try is named for the feature it serves. Renaming keeps its rows, grants,
-- row level security and foreign keys; indexes and constraints are renamed to match.
do $$
begin
  if to_regclass('public.demo_requests') is not null and to_regclass('public.try_requests') is null then
    alter table public.demo_requests rename to try_requests;
    alter index public.demo_requests_user_idx rename to try_requests_user_idx;
    alter index public.demo_requests_created_idx rename to try_requests_created_idx;
    alter table public.try_requests rename constraint demo_requests_pkey to try_requests_pkey;
    alter table public.try_requests
      rename constraint demo_requests_job_id_fkey to try_requests_job_id_fkey;
  end if;

  -- Re-applying every migration recreates the old, empty table; it is never used again.
  if to_regclass('public.demo_requests') is not null and to_regclass('public.try_requests') is not null then
    if exists (select 1 from public.demo_requests) then
      raise exception 'demo_requests has rows next to try_requests; move them before migrating';
    end if;
    drop table public.demo_requests;
  end if;
end
$$;
