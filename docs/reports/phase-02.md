# Reporte — Fase 2: Base de datos y capa de datos

## Resumen
Data plane completo en SQL: 8 migraciones (enums, tablas, `allowed_transitions` generada, RPC `transition_job`, vistas públicas, RLS en todas las tablas, Realtime y cron del sweeper), esquema Drizzle introspectado desde esas migraciones, 8 repositorios tipados y un seed de 8 jobs de muestra validado contra core. Todo probado en Postgres real embebido (PGlite) sin Docker.

## Checklist de la DoD
- [x] Las migraciones aplican limpias en una DB nueva — `schema.test.ts`: aplica bootstrap + 8 migraciones a una DB vacía y **otra vez encima** (idempotentes). ⚠️ El `supabase db push` contra tu proyecto real queda en la lista manual final (requiere tus credenciales).
- [x] El seed carga y todos sus artefactos validan contra core — `seed.test.ts`: 8 jobs (`merged×4, needs_info, rejected, needs_human, review`), >40 artefactos parseados con `parseArtifact`, transiciones legales y en orden temporal, costo del job = suma de sus runs, seed re-ejecutable sin duplicados.
- [x] Tests de RLS — `rls.test.ts` (como `anon` y `authenticated`): leen jobs/agent_runs/artifacts/job_events y las 3 vistas; **no** pueden leer outbox, webhook_deliveries, demo_requests, factory_settings ni allowed_transitions; no pueden leer `repositories.installation_id`; ninguna escritura (8 casos) ni llamar a `transition_job`. RLS habilitado en las 10 tablas (verificado en `pg_class`).
- [x] `transition_job` rechaza ilegales — `transition-job.test.ts`: ilegal, desde terminal, job inexistente, actor malformado, `round > max_rounds`; `job_events` es append-only (UPDATE, DELETE y TRUNCATE fallan).
- [x] Paridad core ↔ DB — enums idénticos a `STAGES/AGENT_ROLES/ARTIFACT_KINDS/RISK_LEVELS`; `allowed_transitions` = `TRANSITIONS`; migración commiteada = `transitionsToSql()`.
- [x] Todo en verde — lint, typecheck, test (345 en total), build, knip.

## Qué se construyó
- `supabase/migrations/` — 0100 enums · 0200 tablas, índices, triggers · 0300 allowed_transitions (generada) · 0400 `transition_job` · 0500 vistas `public_job_cards`, `public_job_detail`, `public_metrics` (excluye `is_sample`) · 0600 RLS + grants · 0700 publicación Realtime · 0800 pg_cron + pg_net (secretos en Vault, no-op hasta que existan).
- `packages/db/src/client.ts` — postgres.js con `prepare: false` (pooler en modo transacción).
- `packages/db/src/schema/generated/` — `drizzle-kit pull` vía `pnpm db:introspect` (aplica migraciones a PGlite temporal y hace pull). CI falla si hay drift.
- `packages/db/src/repositories/` — jobs (lock `FOR UPDATE`, transition vía RPC), agent-runs (timeouts, gasto), artifacts (upsert), events, outbox (`SKIP LOCKED`, backoff exponencial con jitter, dead letter a los 5 intentos, liberación de atascados), deliveries (dedupe), settings, repositories.
- `packages/db/scripts/gen-seed.mts` + `scripts/seed/` — genera `supabase/seed.sql`; falla si un artefacto no cumple el contrato o una transición es ilegal.
- `packages/db/src/test/` — harness PGlite con bootstrap que imita roles y privilegios por defecto de Supabase.

## Calidad
| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ |
| tests | ✅ 67 en db (345 total) · cobertura db 95.5% líneas |
| build | ✅ |
| knip | ✅ |

## Decisiones tomadas
- **PGlite (Postgres 19 WASM)** para tests e introspección: no hay Docker en la máquina y así el CI tampoco lo necesita. Evité features exclusivas de PG >17 (el proyecto de Supabase usa 17).
- **Llaves de Supabase con los nombres nuevos** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`): la doc dice que `anon`/`service_role` son legacy y se deprecan a inicios de 2027.
- **`supabase/config.jsonc`**: el CLI 3.6 ya no genera `config.toml`.
- **Vistas con `security_invoker = true`** para que RLS aplique; las tablas públicas no tienen columnas sensibles (Realtime necesita la fila completa).
- **`transition_job` acepta `p_round` y `p_max_rounds` opcionales**: el plan de core calcula las rondas y la RPC las aplica en la misma sentencia.
- `job_events.job_id` con `on delete restrict`: un job con historial no se puede borrar.
- Repositorio de muestra con `github_repo_id = -1` y autor `sample-author` (claramente ficticios); los issues de muestra enlazan a la lista de issues, no a issues inexistentes.
- Cron: los secretos se leen de Vault con `vault.create_secret(valor, nombre)` (verificado en la doc). La doc advierte que el valor queda en `net.http_request_queue` mientras espera; por eso el secreto del sweeper solo sirve para ese endpoint.

## Problemas encontrados y cómo se resolvieron
- `drizzle-kit pull` deja dos rarezas conocidas (default `[""]` en `text[]` y callbacks con `table` sin usar) → post-proceso determinista en `introspect.mts`.
- El seed tenía un `VALUES` sin cast a `uuid`: lo detectó el test del seed, corregido en el generador.

## Pasos manuales que hizo Jeremy
Ninguno (pendientes en la lista final: crear proyecto Supabase, `supabase link`, `db push`, seed, secretos en Vault).

## Próxima fase
Fase 3 — design system "Midnight Navy" y app shell.
