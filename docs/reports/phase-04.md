# Reporte — Fase 4: Dashboard con datos reales de la DB

## Resumen

Todas las páginas públicas leen del proyecto real de Supabase (`shipyard`, us-east-1): Overview,
Board, Job, Replay y Architecture, más la guía de uso y los registros de decisiones. Leen de las
vistas públicas en Server Components y se actualizan solas por Realtime. La fase tuvo cuatro
pasadas de diseño y claridad, cada una con su propio reporte, y cierra con la batería completa en
verde y la prueba manual de Realtime hecha por Jeremy.

## Checklist de la DoD

- [x] **Las 5 páginas funcionan con el seed.** Overview, Board, Job (`/jobs/[slug]`), Replay
  (`/replay/[slug]`) y Architecture leen del proyecto real. El seed de 8 jobs de muestra se
  aplicó con `supabase db push` y se restaura con `db:reseed-samples`.
- [x] **Realtime verificado.**
  - Prueba manual de Jeremy (hecha a las 11:40): con el board abierto y **Live** en verde, ejecutó
    `transition_job` en el SQL Editor de Supabase y #908 pasó sola de **Review** a **Approve**
    sin recargar. Después restauró las muestras.
  - Prueba automática: `pnpm --filter @shipyard/web e2e:live` repite la misma prueba contra el
    proyecto real. Toca solo filas de muestra y queda fuera del CI.
- [x] **e2e + axe en verde.** 246/246 en 3 corridas seguidas en Chromium, WebKit, Pixel 7 e
  iPhone 14, con axe sin violaciones en cada página.
- [x] **Lighthouse ≥ 95 en local.** 100/100/100/100 en 9 páginas × 2 corridas (tabla abajo).
- [x] **Todo en verde.** Prettier, lint, typecheck, 625 tests unitarios, knip, build y código
  generado al día.

## Qué se construyó

- **Supabase real.** Las 8 migraciones y el seed se aplicaron al proyecto. 59 pruebas
  (`test:remote`, 59/59 antes del renombre de `try_requests`) confirman pg_cron, pg_net y Vault instalados, el sweeper programado, Realtime
  publicando, RLS en las 10 tablas y que `transition_job` rechaza movimientos ilegales.
- **Lectura y Realtime.** `src/server/` lee de las vistas públicas. Cada página escucha Realtime
  como señal de invalidación (`router.refresh`), con reconexión. El indicador muestra
  Connecting, Live, Reconnecting u Offline.
- **Páginas.**
  - Overview: hero, "At a glance", pipeline en vivo, métricas solo de jobs reales con su estado
    vacío, trabajos recientes y "Waiting on a person".
  - Board: columnas por etapa, filtros guardados en la URL, búsqueda y etapas vacías en una línea.
  - Job: línea de tiempo con artefactos, panel de detalles, bloque "Waiting on a person" y tabla
    de agent runs.
  - Replay: reproducción paso a paso a 1×, 4× y 16×.
  - Architecture: diagrama de los tres planos con conectores, la secuencia de una etapa animada y
    los ADR.
  - Guía de uso y ADR: `/docs/usage` y `/docs/decisions`.
- **Producto.**
  - Búsqueda ⌘K de jobs, páginas, etapas y docs.
  - Tour guiado opcional.
  - Metadata, OG, sitemap, robots y JSON-LD.
  - Páginas 404 y de error.
- **Pruebas.** e2e de páginas, navegación medida (<200 ms), regresión visual en 2 motores,
  alineación, texto sin rotar, celular, enlaces internos y coherencia de las muestras.

## Calidad

| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ |
| tests | ✅ 625 (core 265 · db 142 · web 207 · config 11); core al 100 % |
| build | ✅ |
| e2e / axe | ✅ 246/246 × 3 corridas, 0 violaciones |
| Supabase real | ✅ `e2e:live` en verde · ⏳ `test:remote` 56/59: las 3 restantes esperan la migración `try_requests` (ver abajo) |
| knip | ✅ |

**Lighthouse** (build de producción en local, 2 corridas por página):

| Página | Perf/A11y/BP/SEO | LCP | CLS |
|---|---|---|---|
| `/` | 100/100/100/100 | 0.91 s | 0 |
| `/board` | 100/100/100/100 | 0.91 s | 0 |
| `/jobs/907-sign-in-with-github` | 100/100/100/100 | 0.79 s | 0 |
| `/replay` y `/replay/903-…` | 100/100/100/100 | 0.78 s | 0 |
| `/architecture` | 100/100/100/100 | 0.91 s | 0 |
| `/docs/usage` | 100/100/100/100 | 0.90 s | 0 |
| `/docs/decisions` y `/docs/decisions/004-…` | 100/100/100/100 | 0.91 s | 0 |

## Decisiones tomadas

- **Suspense en vez de `loading.tsx`.** Jeremy eligió esta opción: hay 404 reales y Lighthouse
  da 100 en cada corrida (detalle en `phase-04-design.md`).
- **Realtime solo como señal de invalidación.** Los datos siempre vienen de las vistas públicas,
  así nunca se muestra un dato que RLS no permita.
- **Las muestras se reconstruyen en una sola transacción**, con fechas relativas al momento del
  reseed, para que nunca envejezcan. `job_events` sigue siendo append-only.
- **Pruebas aisladas de producción** (ADR-013). Todo el CI corre sobre PGlite, y las migraciones
  llegan a producción solo desde CI, después de que `main` está en verde.
- **Las estadísticas del diff se dejan para la Fase 7**, porque vienen del PR real.

## Problemas encontrados y cómo se resolvieron

Están en los reportes de cada pasada:

- `phase-04-design.md`: pulido estilo Apple y navegación instantánea.
- `phase-04-layout.md`: layout sin tarjetas y pulido de Architecture, Overview, Job y Replay.
- `phase-04-clarity.md`: los 13 puntos de funcionalidad y claridad.
- `phase-04-premium.md`: pulido premium y celular.

## Pasos manuales que hizo Jeremy

- Creó el proyecto de Supabase, puso las llaves en `.env.local` y generó el token de acceso del
  CLI.
- Hizo la prueba manual de Realtime a las 11:40 y restauró las muestras.

## Próxima fase

**Fase 5: integración con GitHub.**

- `packages/github`, el endpoint de webhooks, la verificación OIDC, los endpoints del runner, el
  procesador del outbox y el primer deploy en Vercel.
- Lo que va a necesitar Jeremy, todo gratuito: crear los repos `shipyard` y
  `shipyard-playground`, crear e instalar la GitHub App, conectar Vercel (plan Hobby) y cargar
  las variables de entorno.
- **Pendiente conocido:** la migración `20261216000100_try_requests.sql` (renombra
  `demo_requests` a `try_requests`) ya pasó en PGlite y en los 142 tests de `@shipyard/db`. Por la
  regla de ADR-013, a producción solo llega desde CI, y el job `migrate` corre con el primer push
  a `main` en la Fase 5. Hasta entonces, `test:remote` da 56/59: las 3 pruebas que faltan buscan
  esa tabla, y `relation "public.try_requests" does not exist` es el único error. Se cierra en la
  Fase 5, cuando el job `migrate` la aplique.
