# Reporte — Fase 0: Descubrimiento, fundaciones y tooling

## Resumen
Monorepo pnpm + Turborepo con TypeScript estricto, ESLint con reglas de fronteras probadas, Prettier, Vitest, Husky, commitlint y knip. `apps/web` en Next.js 16.5.1 con Tailwind v4, env validado con Zod y logger pino. CI, ARCHITECTURE.md, 12 ADRs y el análisis de la referencia escritos.

## Checklist de la DoD
- [x] `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` en verde — 6/6 tareas en cada uno; 13 tests (11 de fronteras + 2 de env).
- [x] Commits sin atribución verificados — `git log -1 --format=%B` sin trailers; autor `Jeremy Coto Azofeifa`; `.claude/settings.json` con `"attribution": {"commit": "", "pr": ""}` (clave verificada en la doc oficial; `includeCoAuthoredBy` está deprecada).
- [x] ADRs y ARCHITECTURE escritos — `docs/adr/001…012` (MADR) y `docs/ARCHITECTURE.md`.
- [x] Análisis de la referencia — `docs/research/reference-analysis.md`.
- [x] Regla de fronteras probada con violación intencional — `node:fs`, `@shipyard/db` y `pino` en core (4 errores), `@shipyard/github` en db (error), `@/server/env` en un `"use client"` (error `shipyard/no-server-in-client`); revertido. Además quedó un test permanente (`packages/config/test/boundaries.test.ts`).

## Qué se construyó
- `package.json`, `pnpm-workspace.yaml` (catálogo de versiones), `turbo.json`, `.nvmrc` (24), `.npmrc` (save-exact).
- `packages/config` — tsconfig base/react, ESLint (strict-type-checked + fronteras), Prettier, regla propia `no-server-in-client`.
- `packages/{core,db,github,runner}` — paquetes vacíos con tsconfig, ESLint y Vitest.
- `apps/web` — Next.js 16.5.1, Tailwind 4.3.5, Geist, `server/env.ts` (Zod), `server/logger.ts` (pino), `instrumentation.ts` (valida env al arrancar).
- `.github/workflows/ci.yml` — format, lint, typecheck, test+coverage, build, knip, audit.
- `.husky/` + lint-staged + commitlint (Conventional Commits con scopes).

## Calidad
| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ |
| tests | ✅ 13 pasaron |
| build | ✅ |
| knip | ✅ sin hallazgos |

## Decisiones tomadas
- **TypeScript 6.0.3, no 7.0.2**: `typescript-eslint` y `eslint-config-next` declaran `typescript <6.1`. 6.0.3 es la última estable compatible.
- **ESLint 9.39.5, no 10**: `eslint-plugin-jsx-a11y` (incluido en `eslint-config-next`) solo declara soporte hasta ESLint 9.
- **Node 24 LTS** fijado en `.nvmrc` y `engines`.
- **Fuentes con el paquete `geist`** (archivos locales) en vez de Google Fonts: el build no depende de red.
- **Catálogo de pnpm** para versiones compartidas (una sola fuente de verdad).
- **Fronteras con `no-restricted-imports`** (core sin Node APIs ni deps salvo zod; adapters solo dependen de core) + regla propia para `"use client"`.
- **Supabase CLI y Docker no están instalados**: el CLI se usará vía el paquete npm `supabase`; los tests de DB correrán en PGlite (Postgres en WASM) para no depender de Docker. Se detalla en la Fase 2.
- Acciones de GitHub en sus últimas versiones mayores verificadas (`checkout@v7`, `setup-node@v7`, `pnpm/action-setup@v6`).

## Problemas encontrados y cómo se resolvieron
- Tipos de la regla ESLint propia en JS con `checkJs` → JSDoc explícito.
- knip marcaba dependencias aún no usadas → se agregan en la fase que las usa.

## Pasos manuales que hizo Jeremy
Ninguno (por instrucción, los pasos manuales se agrupan al final).

## Próxima fase
Fase 1 — `@shipyard/core`: máquina de estados, guards, routing, contratos y parsers, 100% de cobertura.
