# Reporte — Fase 1: Dominio (`@shipyard/core`)

## Resumen
El cerebro del sistema, puro y probado: 12 stages, 38 transiciones legales, guards con errores tipados, rondas, routing por riesgo, contratos y parsers Zod para los 12 tipos de artefacto, config schema con `defaultConfig`, generador de la migración `allowed_transitions` y fixtures reutilizables.

## Checklist de la DoD
- [x] 100% de cobertura en líneas y ramas — `pnpm --filter @shipyard/core test:coverage`: Statements 100% (462), Branches 100% (301), Functions 100%, Lines 100%. Umbral 100% forzado en `vitest.config.ts`.
- [x] Tests de propiedades con fast-check — `machine.property.test.ts`: 5.000 transiciones aleatorias + 2.000 recorridos de hasta 40 eventos; ninguna produce una transición ilegal, sale de un terminal o excede el presupuesto de rondas.
- [x] Cero dependencias de runtime fuera de Zod — `dependencies: { zod }`; ESLint prohíbe cualquier otro import en `src/`; `tsconfig.src.json` compila sin tipos de Node.
- [x] API pública documentada con JSDoc — todos los `export` de `src/` tienen JSDoc.
- [x] Todo en verde — lint, typecheck, test (278 en total), build, knip.

## Qué se construyó
- `stages.ts`, `roles.ts`, `risk.ts` — enumeraciones, type guards, parseo de `SURFACES`.
- `transitions.ts` — grafo de 8.2 (+ "cualquier no terminal → merged/rejected"), `transitionsToSql()`.
- `guards.ts` — `planTransition(job, to, evidence)` → `Result<TransitionPlan, TransitionError>`; rondas e incremento de `max_rounds` por feedback.
- `artifacts/markdown.ts` — lector del formato común (encabezado, `## Summary` 3–5 bullets, secciones, fences).
- `artifacts/kinds.ts` — parsers Zod por tipo; devuelven todos los problemas, no solo el primero.
- `config.ts` — schema de `factory/config.json` (+ valida que todo modelo usado tenga precio) y `defaultConfig`.
- `routing.ts`, `cost.ts`, `slug.ts` — routing puro, costo de respaldo, slugs `012-dark-mode-toggle`.
- `__fixtures__/artifacts.ts` — artefactos válidos e inválidos (export `@shipyard/core/fixtures`).
- `scripts/gen-transitions.ts` — `pnpm gen:transitions` / `check:transitions` (en CI).

## Calidad
| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ (src sin tipos de Node + proyecto completo) |
| tests | ✅ 265 en core · cobertura 100% |
| build | ✅ |
| knip | ✅ |

## Decisiones tomadas
- **Precios verificados** en platform.claude.com/docs/en/about-claude/pricing: la referencia tenía mal el cache read de Sonnet 5.5 ($0.20 → **$0.10**). Haiku 5.5 con la tarifa de prompts ≤100k tokens.
- **IDs de modelo completos en config** (`claude-sonnet-5-5`), sin alias, para que el routing sea explícito.
- Los REJECT/NEEDS-INFO también llevan `RISK/SURFACES/RESCOPED` (igual que la referencia).
- Se permiten secciones extra (p. ej. `## Context`) y un título `# …` antes de `## Summary`.
- `merge_method` por defecto `squash`, `concurrency` 2 (el plan de pruebas de la Fase 7 usa 2).
- Los artefactos con ronda llegan como `{ round, artifact }`; un artefacto de otra ronda falla el guard ("from round 1, job is at round 2").
- Evidencia `escalation` (infra, timeout, outbox_dead, merge_failed) permite ir a `needs_human` desde los stages donde el grafo lo permite.
- Slugs cortan en límite de palabra (máx. 48 caracteres).

## Problemas encontrados y cómo se resolvieron
- Ramas inalcanzables por `noUncheckedIndexedAccess` (`?? ""`) → se reestructuró el lector (sin fallbacks muertos) en vez de tests artificiales.
- `Extract<>` daba `never` para `checks`/`merge_checks` → mapa explícito `ArtifactByKind`.

## Pregunta abierta (para la Fase 7, no bloquea)
El grafo no tiene `intake → needs_human`. Si el run de intake falla dos veces por infraestructura (sección 5.3), propongo dejar el job en `intake` con el agent_run fallido y que `/factory retry` lo re-despache. Lo confirmo contigo al llegar ahí.

## Pasos manuales que hizo Jeremy
Ninguno.

## Próxima fase
Fase 2 — data plane: migraciones SQL, RLS, RPC `transition_job`, vistas públicas, repositorios Drizzle y seed. Sin Docker: los tests de DB corren en PGlite; el `supabase db push` real queda para la sección manual final.
