-- Minimal stand-in for what a Supabase project provides before our migrations run:
-- the API roles, their default privileges on public, and the Realtime publication.
-- Used only by tests and introspection (PGlite). Never applied to a real project.
--
-- It mirrors the real project, created with "Grant API access to new tables automatically"
-- off: the Data API roles get no read/write privileges on new objects. Per Supabase docs,
-- tables still keep truncate/references/trigger and sequences keep update, so those remain
-- here and our migrations must revoke them.
-- https://supabase.com/docs/guides/api/securing-your-api#revoke-default-privileges

do $$ begin create role anon nologin noinherit; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin noinherit; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin noinherit bypassrls; exception when duplicate_object then null; end $$;

grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public
  grant truncate, references, trigger on tables to anon, authenticated, service_role;
alter default privileges in schema public grant update on sequences to anon, authenticated, service_role;

do $$ begin create publication supabase_realtime; exception when duplicate_object then null; end $$;
