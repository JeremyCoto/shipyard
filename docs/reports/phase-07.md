# Reporte — Fase 7: Pipeline completo

## Resumen

La fábrica lleva un issue de punta a punta en producción. Recorre intake, spec, build, gate, reviewers y approver, y termina en un merge automático o con una persona decidiendo. Los 6 escenarios del plan corrieron en vivo, junto con el de feedback humano que termina en merge. Todos usaron el cliente de modelo simulado, con un gasto real de **0 USD**.

Las pruebas en vivo encontraron 5 bugs reales. Todos están corregidos, tienen su prueba y están en producción. El más importante fue de seguridad: cómo empuja el builder su rama (ADR-015). La fábrica quedó **pausada**.

## Checklist de la DoD

- [x] **Los 6 escenarios pasan en vivo**, con links a cada issue y PR en la tabla de abajo.
- [x] **Ningún efecto duplicado.** Revisado con consultas de solo lectura a producción:
  - Outbox de jobs reales: 295 efectos, 295 claves de idempotencia distintas y 0 pendientes.
  - `webhook_deliveries`: 934 filas, 934 delivery ids distintos.
  - Comentarios: 0 marcadores repetidos en los 9 issues de la fase. El comentario "Preview deployed" se edita en su lugar y nunca se duplica.
- [x] **El costo de cada job se ve en el dashboard.**
  - La página de cada job muestra el costo ($0.00), la tabla de agent runs con el modelo `simulated` y el preview.
  - Lo comprobé con HTTP 200 en `/jobs/024-…`, `/jobs/028-…` y `/jobs/018-…`, y en el Board y el Overview en producción.
- [x] **Todo en verde:**
  - format, lint, typecheck, `test:coverage` (core al 100 %), build y knip.
  - e2e 310/310 tres veces seguidas.
  - CI verde en los PRs #12, #13, #14, #15 y #16 de `shipyard`, y en los PRs #10, #21, #22 y #23 del playground.

## Los escenarios en vivo (cliente simulado, 0 USD)

Repo: [JeremyCoto/shipyard-playground](https://github.com/JeremyCoto/shipyard-playground). Todos los merges los hizo la App `shipyard-factory-jc`.

| # | Escenario | Issue | PR | Qué pasó |
|---|---|---|---|---|
| 1 | Lógica de bajo riesgo, auto-merge | [#11](https://github.com/JeremyCoto/shipyard-playground/issues/11) | [#14](https://github.com/JeremyCoto/shipyard-playground/pull/14) | Gate PASS, code PASS, APPROVE y merge sin intervención. El issue se cerró y la rama se borró sola. |
| 2 | Cambio de UI, con ux y ui | [#12](https://github.com/JeremyCoto/shipyard-playground/issues/12) | [#13](https://github.com/JeremyCoto/shipyard-playground/pull/13) | Corrieron ux, ui y code y todos dieron PASS. Se hizo merge y el preview quedó registrado y comentado una vez. En la ronda 1 apareció el bug de la carrera de merges (bug 1). |
| 3 | Rompe un test: gate FAIL, luego corrige | [#15](https://github.com/JeremyCoto/shipyard-playground/issues/15) | [#16](https://github.com/JeremyCoto/shipyard-playground/pull/16) | Ronda 1: gate FAIL con el log. Ronda 2: el builder corrige, gate PASS y merge. |
| 4 | Un reviewer pide CHANGES | [#17](https://github.com/JeremyCoto/shipyard-playground/issues/17) | [#20](https://github.com/JeremyCoto/shipyard-playground/pull/20) | Code CHANGES y luego otra ronda con PASS. El merge se bloqueó por el bug 3. Con el arreglo, `/factory feedback` y `/factory retry` lo terminaron en merge, y el CI del PR corrió solo. |
| 5 | Área sensible (una dependencia nueva) | [#18](https://github.com/JeremyCoto/shipyard-playground/issues/18) | [#19](https://github.com/JeremyCoto/shipyard-playground/pull/19) | Intake: riesgo alto, así que lo escala a una persona. Le di `/factory feedback` y corrió una nueva ronda, todo en PASS. **La regla lo volvió a escalar**: el riesgo alto nunca se mergea solo. Queda esperando a una persona, con su pregunta concreta. |
| 5b | ESCALATE, feedback y merge | [#24](https://github.com/JeremyCoto/shipyard-playground/issues/24) | [#25](https://github.com/JeremyCoto/shipyard-playground/pull/25) | Riesgo medio con `factory:sim:escalate`: el approver pregunta a una persona. Le respondí con `/factory feedback`, corrió la ronda 2 y terminó en APPROVE y merge. |
| 6 | Concurrencia: 3 issues con `concurrency: 2` | [#26](https://github.com/JeremyCoto/shipyard-playground/issues/26) · [#27](https://github.com/JeremyCoto/shipyard-playground/issues/27) · [#28](https://github.com/JeremyCoto/shipyard-playground/issues/28) | [#30](https://github.com/JeremyCoto/shipyard-playground/pull/30) · [#29](https://github.com/JeremyCoto/shipyard-playground/pull/29) · [#31](https://github.com/JeremyCoto/shipyard-playground/pull/31) | Etiquetados a la vez a las 13:29:03. #28 esperó en `queued` hasta que #27 hizo merge (13:34:21) y entró a las 13:35. #26 y #27 llegaron a `merging` al mismo tiempo: #27 movió `main` y #26 se re-sincronizó solo (arreglo del bug 1). Los tres terminaron en merge. |

## La regla de riesgo: auto-merge o escalado (ADR-014)

- **Antes:** la decisión vivía solo en el prompt del approver. El approver simulado **siempre** escalaba, y por eso los jobs claros de la Fase 6 terminaron con una persona.
- **Ahora** es una regla determinista en `@shipyard/core` (`merge-policy.ts`). La fuerza el control plane, en el guard de `approve → merging`:
  - Un cambio de **riesgo alto** o con **superficie `security`** siempre va a una persona, aunque el approver diga APPROVE.
  - El riesgo bajo o medio puede mergearse solo.
  - Se configura con `auto_merge.max_risk` en `config.json`, que por defecto es `medium`.
- Eso se ve en #18: dos rondas en PASS y aun así espera a una persona, con el motivo escrito ("Intake rated it high risk…").

## El token del builder: confirmaciones que pediste

**1. ¿Se revoca apenas termina el push, aunque falle?** Sí.

- `DELETE /installation/token` corre en un `finally`. Lo probé con git real: después de un push exitoso, después de un push fallido y con un bundle rechazado.
- En vivo:
  - el primer run del job de push falló por el bug 4, y su log dice `Push token revoked`;
  - con un token emitido igual que en producción, la revocación respondió `204` y el mismo token después respondió `401`.
- Si GitHub no responde, el paso deja un warning y el token igual caduca en menos de una hora.

**2. ¿Solo puede empujar a la rama `factory/` de ese job, nunca a `main`?** Sí, por cuatro capas:

1. **El agente nunca toca el token.**
   - El push corre en un job aparte, `builder-push`, en una VM limpia y en el environment `shipyard-push` (`deployment: false`). Nunca ejecuta código del agente.
   - El control plane solo entrega el token, y solo acepta un build como terminado, si la identidad OIDC trae `environment: shipyard-push`. El job del agente recibe `403 not_push_job`.
2. **Solo sale la rama del job.**
   - Un repo nuevo toma del bundle exactamente `refs/heads/<rama del job>`. Si el bundle trae cualquier otra cosa, se rechaza.
   - Empuja a la rama que nombró el control plane, que solo concede ramas `factory/*` de la ronda actual.
3. **GitHub rechaza `main`.** La protección exige PR y 2 checks. Probado en vivo: `GH006 Protected branch update failed`.
4. **GitHub rechaza cualquier otra rama.** Agregué un ruleset, "Only main and factory branches", con bypass solo para admins. Probado en vivo: `GH013 … creations being restricted`.

Una limitación honesta: dentro de `factory/**`, GitHub no distingue la rama de un job de la de otro. Eso lo garantizan las capas 1 y 2: solo código confiable tiene el token, y solo empuja la rama concedida. Está escrito en ADR-015.

## Qué se construyó

**Núcleo y control plane**

- `packages/core/src/merge-policy.ts`: la regla de auto-merge (ADR-014) y el guard `approve>merging`.
- `packages/core/src/simulation.ts`: los labels `factory:sim:gate-fail|changes|escalate`. Los pone un maintainer y se leen de GitHub, nunca del texto del issue.
- `packages/core/src/push.ts`: el nombre del environment del job de push (`PUSH_ENVIRONMENT`).
- `apps/web/src/server/factory/executor.ts`: re-sincroniza y repite el merge gate cuando `main` se movió, con un máximo de 3 por ronda.
- `apps/web/src/server/factory/webhooks.ts`:
  - registra `preview_url` desde `deployment_status`, buscando el job por rama o por commit;
  - comenta el preview en el PR, en un solo comentario editable.
- `apps/web/src/server/factory/runner.ts`, `control-plane/runner-endpoints.ts`, `app/api/runner/agent-runs/[id]/push-token`: la concesión del token, atada al job de push.
- `apps/web/src/server/oidc/runner-token.ts`: expone el claim `environment`.
- `packages/github`:
  - `pushToken`: un token de instalación limitado a `contents: write` en un solo repo;
  - `isBehind`.

**Runner y kit**

- `packages/runner/src/steps.ts`:
  - `bundle`, que empaqueta solo la rama del job;
  - `push`, que usa un repo nuevo, empuja solo el ref del job, enmascara el token y lo revoca en un `finally`;
  - `complete`, que reporta el commit empujado.
- `factory-kit/.github/workflows/factory.yml`: el builder en dos jobs (`builder` y `builder-push`). Ningún job tiene `contents: write`, y todo checkout usa `persist-credentials: false`.

**Playground (configuración)**

- El environment `shipyard-push`, desplegable solo desde `main`.
- El ruleset "Only main and factory branches".
- "Automatically delete head branches" activado.
- Los 3 labels `factory:sim:*`.

**Documentación**

- ADR-014 y ADR-015, con ADR-007 marcado como enmendado.
- `docs/ARCHITECTURE.md`, con la secuencia actualizada.
- `factory-kit/README.md`, con una sección nueva, "Repository setup".

## Calidad

| Check | Resultado |
|---|---|
| format · lint · typecheck · build · knip | ✅ 0 errores, 0 warnings |
| tests | ✅ **897** (antes 862, al cierre de la 6.E): core 274 · db 152 · web 335 · runner 69 · github 56 · config 11 |
| cobertura | ✅ core 100 % en líneas, ramas, funciones y statements |
| e2e (Chromium, WebKit, móviles) | ✅ 310/310, tres corridas seguidas, local y en CI |
| CI de `main` (`446947f`) | ✅ |
| CI del playground | ✅ 12/12 `success` desde el arreglo, 0 `action_required` |
| Producción | ✅ `/api/health` ok, versión desplegada, fábrica pausada |
| Gasto real | ✅ 0 USD de un tope total de 5 USD |

**Tests borrados:** 2, con justificación. Eran los del runner que revisaban la `git config` del checkout del agente, para que no redirigiera el push. Con el push en un repo nuevo creado por código confiable, esa amenaza ya no existe. Su lugar lo ocupan 7 pruebas con git real: solo el ref del job, bundles con otras ramas, revocación tras éxito y tras fallo, y rutas relativas.

**Evolución del conteo:** 862 → 876 (PR #12) → 880 (#13) → 893 (#14) → 896 (#15) → 897 (#16).

## Bugs que encontraron las pruebas en vivo (todos con su prueba)

1. **Carrera de merges.** Dos jobs listos a la vez: el segundo quedaba atrás de `main` y GitHub rechazaba el merge.
   - Ahora el control plane actualiza la rama y repite el merge gate, hasta 3 veces por ronda.
   - Se vio funcionar en el escenario 6.
2. **El preview nunca se registraba.** Vercel nombra el commit en `deployment.ref`, no la rama. Ahora el job se busca también por commit.
3. **El CI del PR quedaba esperando aprobación desde la ronda 2.**
   - Causa: el push con `GITHUB_TOKEN`. GitHub documenta que eso deja los runs en `action_required`.
   - Arreglo: un token de la App (ADR-015).
4. **El push corría en la misma VM que el agente.**
   - Esto lo encontré revisando el propio arreglo del bug 3, antes de usarlo en vivo.
   - Arreglo: el push pasó a un job aislado con environment, y el token se revoca al terminar.
5. **Rutas relativas en el job de push.** git corre dentro del repo nuevo y no encontraba el bundle.
   - Lo encontró el primer run real.
   - Ahora todas las rutas se resuelven contra el directorio del job, con una prueba que usa la ruta relativa de Actions.

## Decisiones tomadas

- **Feedback humano más allá del límite de rondas.**
  - El tope de 3 aplica a los lazos automáticos: gate FAIL o CHANGES.
  - `/factory feedback` y `/factory retry` son una persona concediendo una ronda más, y también suben el límite del job. Por eso #17 muestra "Round 4 of 5", sin contradicción entre la tarjeta y la página.
- **`/factory retry` tras una falla de infraestructura** abre una ronda nueva de build, porque el build anterior quedó a medias.
- **Pausa = no admitir jobs nuevos (ADR-012).** Los jobs ya en curso terminan su trabajo. Por eso el feedback de #17 corrió con la fábrica pausada.
- **Nombre fijo del artifact (`shipyard-build`).** Los nombres de artifact son por run, y cada run es un solo agent run. Así ninguna línea del workflow interpola inputs.

## Problemas encontrados y cómo se resolvieron

- Los 5 bugs de arriba.
- **El primer intento de la prueba en vivo de protección no probaba nada.**
  - El token no se emitió, porque el JWT de la App no puede leer el repo. Luego hubo un flag inválido en mi script.
  - Lo detecté leyendo el mensaje exacto de GitHub y lo repetí hasta tener los rechazos reales `GH006` y `GH013`.
  - `main` no cambió (`3a4d71a`).
- Los scripts auxiliares de consulta se borraron con el scratchpad. Los reescribí, solo de lectura y sin imprimir secretos.

## Pasos manuales que hizo Jeremy

- Merge con bypass de los PRs del kit en el playground: #10, #21, #22 y #23. Tocan rutas protegidas, así que no pasan por la fábrica.

## Pendiente para Jeremy (no bloquea)

- Borrar `~/Downloads/shipyard-factory-jc.2026-12-15.private-key.pem` y vaciar la Papelera. La llave ya está en Vercel, y la usé por última vez para la prueba de protección.
- **#18 / PR #19** queda abierto a propósito, como el ejemplo de "esperando a una persona". También quedan las ramas de los jobs escalados de la Fase 6. En la Fase 10, para el portafolio, se decide si se cierran con `/factory reject`.

## Próxima fase

**Fase 8: Try it y Operator.**

- `/try`: login con GitHub y plantillas curadas, con límite de un intento cada 24 h.
- `/operator`: kill switch, concurrencia, presupuesto, outbox muerto y deliveries.

Necesitará un paso manual tuyo, gratuito: configurar el **OAuth de GitHub en Supabase Auth**, crear una OAuth App en GitHub y pegar su Client ID y su secreto en Supabase, nunca en el chat. Te guío paso a paso cuando llegue ese punto. Lo pagado sigue reservado para el final de la Fase 10.
