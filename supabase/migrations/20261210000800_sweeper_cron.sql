-- Every minute, pg_cron asks pg_net to POST /api/internal/sweep (ADR-004 backup path).
-- The URL and the shared secret live in Supabase Vault, created once by the operator:
--   select vault.create_secret('https://<deployment>/api/internal/sweep', 'shipyard_sweep_url');
--   select vault.create_secret('<INTERNAL_SWEEP_SECRET>', 'shipyard_sweep_secret');
-- Until both exist the job is a no-op. Skipped entirely where the extensions are unavailable
-- (e.g. the PGlite test database).
do $outer$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron/pg_net not available; sweeper not scheduled';
    return;
  end if;

  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;

  perform cron.schedule(
    'shipyard-sweep',
    '* * * * *',
    $cron$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'shipyard_sweep_url'),
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-shipyard-sweep-secret',
          (select decrypted_secret from vault.decrypted_secrets where name = 'shipyard_sweep_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
      ) as request_id
      where exists (select 1 from vault.decrypted_secrets where name = 'shipyard_sweep_url')
        and exists (select 1 from vault.decrypted_secrets where name = 'shipyard_sweep_secret');
    $cron$
  );
end $outer$;
