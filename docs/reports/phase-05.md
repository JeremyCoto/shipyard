# Reporte — Fase 5: Integración con GitHub (ingreso del control plane)

## Resumen

El control plane recibe y entiende GitHub en producción. Los webhooks llegan firmados y son
idempotentes, el permiso de quien etiqueta se verifica, los efectos salen por el outbox y el
sweeper corre cada minuto desde `pg_cron`. Los runners se autentican con OIDC. La app está
desplegada en **https://shipyard-steel.vercel.app** y conectada a la GitHub App
`shipyard-factory-jc`, instalada solo en `JeremyCoto/shipyard-playground`. El primer issue real
(#1) creó su job y aparece en el board. La fábrica queda **pausada** con un tope de **5 USD** al
día hasta la Fase 6, cuando exista el workflow de los agentes.

## Checklist de la DoD

- [x] **Tests de integración del webhook (firma inválida, duplicado, sin permiso, flujo feliz)**
  - `apps/web/src/server/control-plane/__tests__/endpoints.test.ts`: firma inválida → 401,
    duplicado → `{"status":"duplicate"}` sin efectos, cuerpo demasiado grande → 413 y límite de
    tasa → 429.
  - `apps/web/src/server/factory/__tests__/flow.test.ts`: etiqueta sin permiso → comentario y se
    quita el label; flujo feliz hasta el merge.
  - 25 pruebas de orquestador y 16 de endpoints; todo `pnpm test` pasa (746 unitarias).
- [x] **Redelivery real sin efectos duplicados**
  - El delivery `issues.labeled` (`c7ca03cc-f99c-11f1-9eb3-c2b2767eafe1`) se reenvió con la API de
    la App (`POST /app/hook/deliveries/{id}/attempts` → 202).
  - Producción respondió 200 `{"status":"duplicate"}`.
  - Después siguió habiendo 1 job real, 1 comentario en el issue y 2 filas en el outbox. No se
    duplicó nada.
- [x] **Etiquetar un issue real crea el job y aparece en el board en vivo**
  - [Issue #1](https://github.com/JeremyCoto/shipyard-playground/issues/1) → delivery
    `issues.labeled` procesado → job `001-add-a-reset-button` en `queued`.
  - La App comentó con el marcador `<!-- shipyard -->` ("The factory is paused, so this issue is
    queued…") e ignoró su propio comentario (delivery `issue_comment` → `ignored`).
  - El board de producción lo muestra ("Showing 1 of 1 jobs", sin muestras) y el badge de
    Realtime llega a **Live** en 1–2 s en Chromium y WebKit.
  - [Página del job](https://shipyard-steel.vercel.app/jobs/001-add-a-reset-button).
- [x] **OIDC probado**
  - Unitario: tokens firmados por un JWKS de prueba (audiencia, emisor, expiración,
    repositorio, workflow, evento).
  - En vivo, con un token real de GitHub Actions
    ([run 49917004249](https://github.com/JeremyCoto/shipyard-playground/actions/runs/49917004249)):

    | Caso | Respuesta de producción |
    |---|---|
    | Sin token | `401 missing_token` |
    | Token con otra audiencia | `401 invalid_token` |
    | Token válido, run inexistente | `404 run_not_found` |

    El 404 solo es posible si el token pasó firma, emisor, audiencia, repositorio, workflow fijado
    a `main` y evento `workflow_dispatch`.
- [x] **Todo en verde**: ver la tabla de Calidad. El CI de GitHub Actions también pasa entero en
  `main`.

## Qué se construyó

- `packages/github`:
  - cliente de la App con installation tokens cacheados, reintentos y throttling;
  - verificación HMAC en tiempo constante;
  - servicios: labels, comentarios con marcador, PRs, check runs, dispatch, update-branch, merge,
    permisos y lectura de issues.
- `apps/web/src/server/oidc`: verificador de tokens de runner (jose, JWKS de GitHub) que fija el
  repositorio, el workflow del branch base y `workflow_dispatch`.
- `apps/web/src/server/factory`: el orquestador.
  - Entrada a etapas y efectos tipados en el outbox.
  - Admisión con lock por concurrencia, presupuesto y pausa.
  - Fallos con un re-despacho y escalamiento.
  - Comandos `/factory feedback|reject|retry`.
  - Webhooks: issues, comentarios, PRs, workflow_run, deployment_status e instalación.
- `apps/web/src/server/control-plane` y `src/app/api/*`:
  - `POST /api/webhooks/github` (firma → límite de tasa → idempotencia → handler → outbox con
    `after()`);
  - runner `start` / `context` / `complete` (OIDC);
  - `POST /api/internal/sweep` (secreto en header);
  - `GET /api/health`.
- `packages/db`: búsquedas por PR, rama y run; lock de admisión; reproceso de deliveries fallidas;
  outbox atascado detectado por hora de reclamo; muestras fuera de capacidad, gasto y timeouts.
- `.github/workflows/visual-baselines.yml`: genera bajo demanda las líneas base visuales de Linux
  que usa el CI.
- `apps/web/src/components/job/queued-panel.tsx` + `src/lib/queue.ts`: un job en cola explica por
  qué espera.
- `docs/ARCHITECTURE.md`: notas de implementación (reviewers, branch base, PR fuera de draft antes
  del merge, deliveries, muestras inertes).

## Calidad

| Check | Resultado |
|---|---|
| format · lint · typecheck · knip | ✅ 0 errores, 0 warnings |
| tests unitarios | ✅ 746 (core 265 · db 149 · web 269 · github 52 · config 11); orquestador ~97 % de líneas |
| Supabase real (`test:remote`) | ✅ 59/59 |
| build | ✅ local y en Vercel |
| e2e (Chromium, WebKit, Pixel 7, iPhone 14) | ✅ 246/246 local; CI en verde en `main` |
| Lighthouse en **producción** | ✅ 100/100/100/100 en `/`, `/board`, `/replay`, `/architecture`, `/docs/usage` y dos jobs; LCP de 0.92 a 1.20 s; CLS 0 |
| gitleaks (todo el historial) | ✅ 108 commits, 0 hallazgos |
| `pnpm audit --audit-level=high` | ✅ 0 altas (1 moderada en esbuild, dentro de drizzle-kit: solo dev, no llega a producción) |

## Decisiones tomadas

- **Un run de Actions por reviewer**, en vez de una matriz: cada uno se reintenta, expira y se
  cobra por separado. El job sale de `review` cuando reporta el último reviewer ruteado.
- **Todo workflow se despacha desde el branch base**, con la rama del job como input. Una rama no
  puede cambiar el workflow ni la identidad OIDC con la que se la juzga.
- **El PR sale de draft al entrar a `merging`**, porque GitHub no mergea drafts. Un merge humano en
  esa ventana se ignora y se registra, según la sección 8.3.
- **Permiso `Deployments: Read-only` en la App**, que el prompt no listaba. GitHub lo exige para
  enviar `deployment_status`, de donde sale la URL del preview.
- **`SUPABASE_SECRET_KEY` no se sube a Vercel**: el servidor no la usa; escribe por `DATABASE_URL`.
  Mínimo privilegio.
- **Los previews tienen solo la base de datos y las llaves públicas.** No reciben los secretos de la
  App, del webhook ni del sweeper, y `canAct` les impide actuar (ADR-013).
- **Margen de la prueba de navegación en CI: 400 ms**, contra 200 ms en local. Los runners de GitHub
  dibujan WebKit sin GPU en vCPU compartidos: Replay midió 231–243 ms en el CI y 53–77 ms en local.
  Probé dos hipótesis de optimización (animación `layout` de la tarjeta y árboles de artefactos):
  ninguna cambió la medición de forma significativa. En Chromium con la CPU frenada 6 veces,
  Replay mide igual que Board y Overview. El límite de 200 ms se sigue exigiendo en la batería local.
- **Fábrica pausada y tope diario de 5 USD** desde ahora, antes de cualquier llamada a un modelo.
- **Workflow temporal en el playground**: `factory.yml` hoy solo contiene la prueba de OIDC. La Fase
  6 lo reemplaza por el kit completo.

## Problemas encontrados y cómo se resolvieron

1. **El push inicial a GitHub se cortaba**: el repo pesa unos 84 MB por las capturas.
   Solución: subir el buffer y usar HTTP/1.1.
2. **El CI fallaba en el chequeo del esquema**: `drizzle-kit pull` genera sin formato.
   Solución: el script de introspección pasa Prettier; la regeneración ahora es byte a byte
   idéntica.
3. **Lint y typecheck fallaban en un checkout limpio**: los tipos de ruta de Next no existen hasta
   correr `next typegen`. Solución: ambos scripts lo corren primero.
4. **Las líneas base visuales eran de macOS.** Solución: un workflow las genera en el mismo runner
   de Ubuntu; las revisé antes de commitearlas.
5. **Vercel: el build no veía las variables de entorno**, por el modo estricto de Turborepo.
   Solución: declararlas en `turbo.json`; los secretos van en `passThroughEnv`, fuera del hash de
   caché.
6. **Bug real en `nav.ts`**: con `NEXT_PUBLIC_SOURCE_URL` definida, `SOURCE_URL` leía el patrón en
   su zona muerta temporal, y fallaba el build de toda ruta que importa la navegación. Solución:
   definir el patrón antes; una prueba carga el módulo con la variable y falla sin el arreglo.
7. **El test remoto de migraciones tenía la lista fija.** Solución: ahora la compara con la carpeta
   `supabase/migrations`.
8. **El id de un delivery de GitHub supera `Number.MAX_SAFE_INTEGER`** y se redondeaba (404 al
   reenviar). Solución: el script de verificación lo lee como texto.
9. **Claridad con el primer job real en cola.**
   - "In flight" lo contaba como trabajando; ahora el conteo separa la cola ("· 1 queued").
   - La página decía "Running for"; ahora dice "Waiting for".
   - La página ahora abre explicando por qué espera (fábrica pausada, o capacidad y presupuesto).

## Pasos manuales que hizo Jeremy

1. Crear el secreto `SUPABASE_DB_URL` en el environment `production` del repo.
2. Crear la GitHub App: webhook, secreto, permisos y eventos.
3. Generar la llave privada.
4. Bajar el permiso Deployments a Read-only.
5. Instalar la App solo en `shipyard-playground`.

## Próxima fase

**Fase 6 — Playground y factory kit; intake en vivo.** Sin pagos:

- Construir la app "Focus" en el playground: tests, CI, `AGENTS.md`, deploy en Vercel con previews
  y branch protection con `shipyard/gate`.
- Empaquetar `packages/runner` en `factory/runner.mjs`.
- Escribir el factory kit (workflow, `checks.sh`, `config.json` y los 8 prompts) con un cliente de
  modelo simulado, que se cambia por el real con una sola variable de entorno.
- Correr intake de punta a punta con los 3 casos (claro, ambiguo y malicioso) sin gastar en la API.

Jeremy va a necesitar: conectar el playground a Vercel (yo lo dejo listo por CLI) y, solo al final
de la Fase 10, la llave de Anthropic, con un costo estimado antes de pedirla.
