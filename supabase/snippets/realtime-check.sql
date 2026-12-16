-- Realtime check: finish the review of sample job #908 the way the orchestrator would, then
-- move it to approve. Run it in the Supabase SQL editor with /board open and watch the card
-- move without a reload. Undo with: pnpm --filter @shipyard/db db:reseed-samples
--
-- The orchestrator only approves once every routed reviewer has passed, so this closes the
-- two open reviewer runs with PASS, stores their artifacts and adds their cost to the job.
-- One transaction: either all of it happens or none of it.
begin;

do $$
declare
  v_job uuid;
  v_now timestamptz := now();
  v_ux uuid;
  v_ui uuid;
begin
  select id into v_job
  from public.jobs
  where issue_number = 908 and is_sample and stage = 'review'
  for update;
  if v_job is null then
    raise exception 'Sample job #908 is not in review. Restore the samples first: pnpm --filter @shipyard/db db:reseed-samples';
  end if;

  update public.agent_runs
  set status = 'succeeded', verdict = 'PASS', input_tokens = 18400, output_tokens = 1650,
      cost_usd = 0.079950, duration_ms = 96000, finished_at = v_now
  where job_id = v_job and round = 1 and role = 'reviewer_ux' and status = 'running'
  returning id into v_ux;

  update public.agent_runs
  set status = 'succeeded', verdict = 'PASS', input_tokens = 15200, output_tokens = 980,
      cost_usd = 0.019100, duration_ms = 41000, finished_at = v_now
  where job_id = v_job and round = 1 and role = 'reviewer_ui' and status = 'running'
  returning id into v_ui;

  if v_ux is null or v_ui is null then
    raise exception 'Sample job #908 has no open UX and UI reviews. Restore the samples first: pnpm --filter @shipyard/db db:reseed-samples';
  end if;

  insert into public.artifacts (job_id, round, kind, content_md, header, summary, agent_run_id, created_at)
  values
    (v_job, 1, 'review_ux', E'VERDICT: PASS\n\n## Summary\n- Passed with no findings\n- Shortcuts are ignored while typing in a field\n- The shortcut hint is announced to screen readers\n\n## Findings\nNone.\n\n## Notes\n1. Nothing blocking.\n',
     '{"verdict":"PASS"}'::jsonb,
     array['Passed with no findings', 'Shortcuts are ignored while typing in a field', 'The shortcut hint is announced to screen readers']::text[],
     v_ux, v_now),
    (v_job, 1, 'review_ui', E'VERDICT: PASS\n\n## Summary\n- Passed with no findings\n- The shortcut hint uses the existing kbd style\n- Layout is unchanged on small screens\n\n## Findings\nNone.\n\n## Notes\n1. Nothing blocking.\n',
     '{"verdict":"PASS"}'::jsonb,
     array['Passed with no findings', 'The shortcut hint uses the existing kbd style', 'Layout is unchanged on small screens']::text[],
     v_ui, v_now);

  update public.jobs set cost_usd = cost_usd + 0.079950 + 0.019100 where id = v_job;

  perform public.transition_job(v_job, 'approve', 'system');
end
$$;

commit;
