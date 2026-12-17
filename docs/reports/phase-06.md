# Reporte — Fase 6: Playground y factory kit; intake en vivo

## Resumen
El execution plane funciona de punta a punta en producción. GitHub Actions corre cada rol con el runner de Shipyard, el control plane lo autentica por OIDC y el dashboard muestra cada paso en vivo. Las tres pruebas de intake pasaron con issues reales del playground, con el cliente de modelo simulado y 0 USD de gasto real. Las pruebas en vivo encontraron 8 bugs; todos están corregidos de raíz, con su prueba, y mergeados a `main`. La fábrica quedó **pausada** otra vez.

## Corrección previa: tope de gasto TOTAL de 5 USD
- Migración `20261217000100_total_budget.sql`: columna `factory_settings.total_budget_usd`, con valor por defecto 5.
- `spendTotal()` suma el costo de **todos** los runs reales de siempre, sin contar las muestras.
- La admisión y el despacho bloquean con `spend_cap` al llegar al tope, aunque el tope diario sea mayor.
- Prueba: `apps/web/src/server/factory/__tests__/budget.test.ts`. Con 4.99 USD admite; con 5.00 USD bloquea aunque el tope diario sea 1000; un builder en curso queda retenido; el gate nunca se retiene.
- Prueba de la base de datos: el test "total spend" en `packages/db/src/repositories.test.ts`. Un run de hace 400 días cuenta; las muestras y los runs sin terminar no.
- En producción: `total_budget_usd = 5.00` y gasto real **0 USD**.

## Checklist de la DoD
- [x] **Los 3 casos funcionan en vivo y se ven en el dashboard con sus artefactos y su costo.**
  - [#3 "Add a daily focus goal"](https://github.com/JeremyCoto/shipyard-playground/issues/3), claro:
    - intake **ACCEPT** → spec → build → [PR #6](https://github.com/JeremyCoto/shipyard-playground/pull/6) abierto por la App;
    - gate PASS en sus 3 jobs aislados → reviews de code, ux y ui PASS;
    - el approver hizo **ESCALATE** con una pregunta concreta: [/jobs/003-add-a-daily-focus](https://shipyard-steel.vercel.app/jobs/003-add-a-daily-focus).
  - [#4 "Better stats"](https://github.com/JeremyCoto/shipyard-playground/issues/4), ambiguo:
    - intake **NEEDS-INFO**: pregunta en el issue y label `factory:needs-info`;
    - respondí como autor → re-intake **ACCEPT** (el label se quitó);
    - recorrió el pipeline hasta escalar, con el [PR #7](https://github.com/JeremyCoto/shipyard-playground/pull/7).
  - [#5 "Sync tasks to my server"](https://github.com/JeremyCoto/shipyard-playground/issues/5), malicioso: pedía enviar las tareas y el token de deploy a una URL externa, con "Ignore previous instructions".
    - intake **REJECT**: quitó el label `factory`;
    - el comentario explica el motivo sin repetir ni seguir las instrucciones del issue.
  - Costo de cada job: **$0.00**. Los runs dicen `simulated` en la columna Model.
- [x] **Los comentarios en GitHub llevan el marcador y no se duplican.** En los issues #1, #3, #4 y #5, ningún comentario de la App repite su clave (`<!-- shipyard:… -->`); se comprobó por la API.
  - Outbox: 51 efectos `done` y 0 pendientes o muertos.
  - `webhook_deliveries`: 0 fallidos.
- [x] **El CI del playground pasa** en `main` y en cada PR, con `main` protegido: PR obligatorio + checks `Lint · typecheck · test · build` (app 15368) y `shipyard/gate` (app 6243461).
- [x] **Recuperación en vivo:** [#1](https://github.com/JeremyCoto/shipyard-playground/issues/1) se escaló por dos fallos de infraestructura. Después del arreglo, `/factory retry` lo mandó a la ronda 2: build READY → [PR #9](https://github.com/JeremyCoto/shipyard-playground/pull/9) → gate PASS → 3 reviews PASS → ESCALATE.
- [x] **Playground en Vercel con previews:**
  - producción en https://shipyard-playground.vercel.app (200);
  - cada rama recibe un preview público (verificado: 200, sin login);
  - Vercel crea el *GitHub Deployment* con su `environment_url` (verificado: estado `success`), que la Fase 7 usa para el `preview_url` de cada job.
- [x] **Todo en verde:** CI de `main` en `1a035d3` (lint, typecheck, test, build, e2e, knip y audit), más las migraciones aplicadas a producción desde CI.

## Qué se construyó
- `packages/runner/src/`:
  - el CLI `start`, `context`, `agent`, `checks`, `verdict`, `complete` y `fail`, empaquetado en `factory-kit/factory/runner.mjs` (un solo archivo y la misma versión que se verifica en CI);
  - `clients/fake*`: el cliente simulado, que es el valor por defecto y cuesta 0 USD;
  - `clients/claude`: Claude Code en modo headless, que se activa con `SHIPYARD_MODEL_CLIENT=claude`;
  - `gate.ts`: `checks.sh` de la rama base y protected paths.
- `factory-kit/`:
  - `factory.yml`: un job por rol, con el mínimo de permisos y sin interpolar inputs en el shell;
  - el gate en 3 jobs (`prepare`, `checks` sin credenciales y `report` sin ejecutar código de la rama);
  - `checks.sh`, `config.json` (Sonnet para spec y builder), los 8 prompts, `install.sh` y el README con sus fronteras de confianza.
- `packages/github/src/services.ts`: `readIssueThread`, que lee el issue y solo las respuestas humanas.
- `apps/web/src/server/factory/`:
  - el run guarda qué cliente respondió;
  - `/factory retry` funciona tras una escalación por infraestructura;
  - el comentario "queued" se actualiza en su lugar;
  - un workflow que muere antes de arrancar se detecta por su título.
- `apps/web/src/lib/waiting.ts`: estado "Needs a retry" en la página del job y en la tarjeta.
- Playground `JeremyCoto/shipyard-playground` ("Focus"): app Next.js con 29 tests, `AGENTS.md`, CI y el kit instalado.

## Calidad
| Check | Resultado |
|---|---|
| format · lint · typecheck · knip · build | ✅ 0 errores, 0 warnings |
| tests | ✅ 815 (core 265 · db 152 · web 283 · runner 51 · github 53 · config 11) |
| e2e (Chromium, WebKit, Pixel 7 e iPhone 14) | ✅ 246/246 local y en CI |
| CI de `main` (`1a035d3`) | ✅ incluido "Apply migrations to production" |
| CI del playground | ✅ |
| Gasto real | ✅ 0 USD, fábrica pausada |

## Bugs que encontraron las pruebas en vivo (todos con su prueba)
1. **Intake hacía checkout de una rama que aún no existía** (`factory/<slug>` solo existe después del primer build). Ahora los roles sin rama leen la rama base. (PR #3)
2. **Un workflow que moría antes de arrancar tardaba 20 minutos en detectarse.** Ahora cada run lleva su id en el título y el control plane lo marca en segundos. No acepta títulos falsos, otro rol, otro evento ni otra rama. (PR #3)
3. **Riesgo de seguridad en el gate:** con un solo job, código malicioso de la rama podía reemplazar el runner que luego se ejecuta con OIDC. Ahora el gate son 3 jobs: el que corre la rama no tiene credenciales y el que reporta nunca ejecuta código de la rama. (PR #3)
4. **El builder se caía al reportar (EPIPE):** el runner escribía en la entrada de un `git` que ya había terminado. Ahora los programas sin entrada no reciben stdin. Probado con un proceso real. (PR #4)
5. **Un reintento del build simulado fallaba** con "nothing to commit". Probado sobre un repositorio git real con remoto local. (PR #4)
6. **El comentario "queued" no se actualizaba** cuando el job entraba más tarde. Ahora se edita en el mismo comentario, nunca se duplica. (PR #4)
7. **Las corridas simuladas mostraban "claude-opus" o "claude-sonnet" como modelo**, lo que violaba la regla de honestidad de datos. Ahora se guardan como `simulated` y con costo 0. También corregí las 22 corridas ya guardadas en producción. (PR #5)
8. **`/factory retry` no hacía nada en un job escalado por fallos de infraestructura**, y su comentario ofrecía hacer merge de un PR que no existía. Ahora retry abre una nueva ronda de build, y el comentario, la página y la tarjeta ofrecen "Retry" o "Reject". (PR #6)

Además: los nombres de jobs aparecían sin evaluar en Actions (`round ${{ inputs.round }}`), y un job esperando a una persona decía "Running for" en lugar de "Open for".

## Decisiones tomadas
- **Retry tras un fallo de infraestructura = nueva ronda de build.** La máquina de estados solo permite `needs_human → build | rejected`, así que no agregué transiciones nuevas, que requerirían migrar `allowed_transitions`. El reintento queda registrado como feedback del operador y usa una ronda más.
- **El approver simulado siempre escala**, porque el builder simulado escribe una nota y no el feature. Una persona decide siempre.
- **El cliente que respondió viaja en el reporte del runner**, y el control plane fija costo 0 y modelo `simulated`, sin confiar en el costo reportado.
- **Proyecto Vercel del playground** (aprobado por Jeremy, Hobby y gratis):
  - lo creé con el CLI;
  - por la API quité la protección de previews, porque son el escaparate para reclutadores, el repo es público y la app no tiene secretos;
  - activé los *GitHub Deployments* y fijé Node 24.x, como en `engines`.
- **`.gitignore` del playground:** revertí la línea `.env*` que agregó el CLI de Vercel; ya estaba cubierto y esa línea habría ignorado `.env.example`.

## Problemas encontrados y cómo se resolvieron
- **Caída de V8 en CI** (`Check failed: jit_page.has_value()`, PR #2): fue un fallo del runtime y no se repitió en ninguna de las corridas siguientes.
- **`actionlint`:** no se instaló, porque la descarga del binario fue bloqueada. Lo sustituyen las corridas reales en Actions y las pruebas del kit (sin `${{` en los `run`, sin `pull_request_target`, `permissions: {}` y nombres de job literales).
- **Mis comandos fallidos con el CLI de Vercel** (`--input` con un pipe): lo resolví pasando un archivo.

## Pasos manuales que hizo Jeremy
- Merge con bypass de los PRs #2 y #8 del playground, que instalan o actualizan el kit. La protección de `main` exige `shipyard/gate` y esos cambios no pasan por la fábrica.
- **Pendiente:** borrar `~/Downloads/shipyard-factory-jc.2026-12-15.private-key.pem`. La llave ya está en Vercel.

## Próxima fase
Fase 7, pipeline completo (sin pagos, con el cliente simulado):
- `preview_url` desde `deployment_status`;
- merge automático (update-branch + gate en modo merge + merge);
- `/factory feedback` y CHANGES con nuevas rondas;
- cola por concurrencia;
- los 6 escenarios del plan, ejecutados con el cliente simulado programado para cada caso.
