-- Last line of defense for the job graph (ADR-003). Guards that need evidence live in
-- @shipyard/core and run in the same transaction before this is called.

create or replace function public.transition_job(
  p_job_id uuid,
  p_to_stage public.job_stage,
  p_actor text,
  p_payload jsonb default '{}'::jsonb,
  p_round integer default null,
  p_max_rounds integer default null
)
returns public.jobs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.jobs;
  v_from public.job_stage;
begin
  select * into v_job from public.jobs where id = p_job_id for update;
  if not found then
    raise exception 'job % not found', p_job_id using errcode = 'P0002';
  end if;

  v_from := v_job.stage;

  if v_from in ('merged', 'rejected') then
    raise exception 'job % is in terminal stage %', p_job_id, v_from using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.allowed_transitions
    where from_stage = v_from and to_stage = p_to_stage
  ) then
    raise exception 'illegal transition % -> % for job %', v_from, p_to_stage, p_job_id
      using errcode = 'P0001';
  end if;

  update public.jobs set
    stage = p_to_stage,
    round = coalesce(p_round, round),
    max_rounds = coalesce(p_max_rounds, max_rounds),
    started_at = case when v_from = 'queued' and started_at is null then now() else started_at end,
    finished_at = case when p_to_stage in ('merged', 'rejected') then now() else finished_at end
  where id = p_job_id
  returning * into v_job;

  insert into public.job_events (job_id, type, from_stage, to_stage, actor, payload)
  values (p_job_id, 'transition', v_from, p_to_stage, p_actor, coalesce(p_payload, '{}'::jsonb));

  return v_job;
end;
$$;

revoke all on function public.transition_job(uuid, public.job_stage, text, jsonb, integer, integer) from public;
