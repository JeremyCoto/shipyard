-- Minimal stand-in for what a Supabase project provides before our migrations run: the API
-- roles, schema usage and the Realtime publication. Default privileges are added per mode by
-- migrations.ts. Used only by tests and introspection (PGlite). Never applied to a real project.

do $$ begin create role anon nologin noinherit; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin noinherit; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin noinherit bypassrls; exception when duplicate_object then null; end $$;

grant usage on schema public to anon, authenticated, service_role;

do $$ begin create publication supabase_realtime; exception when duplicate_object then null; end $$;
