-- A lifetime spending cap for real jobs (ADR-012), next to the daily one. Admission and every
-- model dispatch stop once real agent runs have cost this much in total. Null means no cap.
alter table public.factory_settings
  add column if not exists total_budget_usd numeric(10, 2)
    check (total_budget_usd is null or total_budget_usd > 0);

-- Until the factory has proven itself, it may spend 5 USD in total.
update public.factory_settings set total_budget_usd = 5 where total_budget_usd is null;
alter table public.factory_settings alter column total_budget_usd set default 5;
