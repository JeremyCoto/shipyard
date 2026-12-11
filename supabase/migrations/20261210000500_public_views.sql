-- Stable, read-only API for the public dashboard. security_invoker makes RLS apply.

create or replace view public.public_job_cards with (security_invoker = true) as
select
  j.id,
  j.slug,
  j.issue_number,
  j.issue_title,
  j.issue_url,
  j.issue_author,
  j.stage,
  j.risk,
  j.surfaces,
  j.round,
  j.max_rounds,
  j.pr_number,
  j.pr_url,
  j.preview_url,
  j.routed_reviewers,
  j.cost_usd,
  j.is_sample,
  j.queued_at,
  j.started_at,
  j.finished_at,
  j.updated_at
from public.jobs j;

create or replace view public.public_job_detail with (security_invoker = true) as
select
  c.*,
  j.rescoped,
  j.branch,
  j.head_sha,
  r.owner as repo_owner,
  r.name as repo_name
from public.public_job_cards c
join public.jobs j on j.id = c.id
join public.repositories r on r.id = j.repository_id;

-- Real jobs only: samples never count toward public metrics.
create or replace view public.public_metrics with (security_invoker = true) as
with real_jobs as (
  select * from public.jobs where not is_sample
),
finished as (
  select * from real_jobs where finished_at is not null
)
select
  (select count(*) from real_jobs)::integer as jobs_total,
  (select count(*) from real_jobs where stage not in ('merged', 'rejected'))::integer as jobs_active,
  (select count(*) from finished where stage = 'merged')::integer as jobs_merged,
  (select count(*) from finished where stage = 'rejected')::integer as jobs_rejected,
  (select count(*) from real_jobs where stage = 'needs_human')::integer as jobs_needs_human,
  (
    select count(*) from real_jobs j
    where exists (
      select 1 from public.job_events e
      where e.job_id = j.id and e.to_stage = 'needs_human'
    )
  )::integer as jobs_ever_escalated,
  (
    select count(*) from finished j
    where j.stage = 'merged' and not exists (
      select 1 from public.job_events e
      where e.job_id = j.id and e.to_stage = 'needs_human'
    ) and exists (
      select 1 from public.job_events e
      where e.job_id = j.id and e.from_stage = 'merging' and e.to_stage = 'merged'
    )
  )::integer as jobs_auto_merged,
  coalesce((select avg(cost_usd) from finished), 0)::numeric(12, 6) as avg_cost_usd,
  coalesce((select sum(cost_usd) from real_jobs), 0)::numeric(12, 6) as total_cost_usd,
  (
    select extract(epoch from percentile_cont(0.5) within group (order by finished_at - queued_at))::integer
    from finished where stage = 'merged'
  ) as median_lead_time_seconds;
