// Maintenance that goes around normal rules on purpose. Never called by the app.

/** Runs SQL inside an open transaction (PGlite or postgres.js). */
export type TransactionExec = (sql: string) => Promise<unknown>

/**
 * Puts the sample jobs back exactly as the seed defines them, e.g. after a live Realtime check moved one.
 * Only rows of `is_sample` jobs are touched. job_events is append-only, so its guard is lifted
 * for this transaction alone; any failure rolls everything back, guard included.
 */
export async function reseedSamples(exec: TransactionExec, seedSql: string): Promise<void> {
  await exec("alter table public.job_events disable trigger job_events_append_only")
  await exec(
    "delete from public.job_events where job_id in (select id from public.jobs where is_sample)",
  )
  // agent_runs, artifacts and outbox rows go with their job (on delete cascade).
  await exec("delete from public.jobs where is_sample")
  await exec("alter table public.job_events enable trigger job_events_append_only")
  await exec(seedSql)
}
