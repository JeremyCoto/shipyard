# Reporte — Fase 10: Cierre del proyecto

## Resumen

Shipyard quedó documentado y revisado para que un reclutador entienda el sistema sin ayuda:

- **Documentación:** README completo (banner, GIF del replay, diagramas de flujo y arquitectura,
  métricas reales de producción, quickstart), ARCHITECTURE con las secciones 6 y 7, CONTRIBUTING,
  el caso de estudio y el guion de demo de 60 segundos.
- **`pnpm sandbox`:** el dashboard corre en local sin cuentas ni llaves, con una base en memoria y
  los jobs de muestra.
- **Revisión final del código:** cinco problemas reales encontrados y corregidos, cada uno con su
  prueba (detalle abajo).
- **Topes de gasto como techo real:** ninguna combinación de ejecuciones simultáneas puede pasar
  el tope total de 5 USD ni el presupuesto diario.

Producción: https://shipyard-steel.vercel.app (versión `2538f8b`). La base de datos responde, la
fábrica está pausada y el gasto total es de 0.00 USD.

**Pendiente:** la parte pagada (3 jobs reales con la API de Anthropic). Espera tu sí.

## Checklist de la DoD

- [x] **README final.**
  - Banner, GIF del replay del job #36, dos diagramas Mermaid (flujo de un job y arquitectura) y la
    tabla de planos.
  - Métricas reales de producción al 26 de diciembre de 2026, decisiones con links a sus ADRs,
    quickstart, comandos, pruebas, seguridad, roadmap, créditos y licencia MIT.
  - Verificado en GitHub: la imagen, el GIF y los 4 diagramas se muestran, y todos los links
    responden 200.
- [x] **Caso de estudio y guion de demo.** `docs/portfolio/case-study.md` y
  `docs/portfolio/demo-script.md`.
- [x] **ARCHITECTURE, SECURITY y CONTRIBUTING al día.**
  - ADRs 014–016, la política de merge, `/try`, el operador y el hardening.
  - Cada afirmación se comprobó contra el código. Donde el código no la cumplía, se corrigió el
    código, no el texto. Ejemplo: la guardia `server-only`.
- [x] **`pnpm sandbox`.**
  - Probado en el puerto 3300: `/api/health` responde `acting: false` y todas las páginas, 200.
  - Al detenerlo, tanto normalmente como en medio del arranque, no queda ningún proceso ni puerto
    abierto.
- [x] **Revisión final del código.** Sin `any`, `@ts-ignore`, `eslint-disable`, pruebas saltadas,
  `console.log` ni `TODO`. Ningún archivo pasa de 800 líneas. Los archivos generados (transiciones,
  seed, docs y bundle del runner) están al día.
- [x] **gitleaks.** Sin fugas en ninguno de los más de 400 commits del historial. En la carpeta de
  trabajo, lo único que marca son las compilaciones locales (`.next*`, ignoradas por git: es
  código de la librería de GitHub que menciona la cabecera de una llave PEM) y `.env.local`
  (ignorado por git, es donde deben estar).
- [x] **`SUPABASE_ACCESS_TOKEN` borrado de `.env.local`.**
  - No aparece en ningún commit.
  - CI migra con `SUPABASE_DB_URL`, no con ese token.
  - `.env.example` lo deja como variable opcional vacía, para `pnpm sb link`.
- [ ] **Parte pagada.** Espera tu sí (ver el final de este reporte).
- [ ] **Decisión del historial de git.** Espera tu decisión (ver abajo).

## Lo que encontré y corregí en la revisión final

| # | Problema | Riesgo | Corrección | Prueba |
| --- | --- | --- | --- | --- |
| 1 | Solo 4 de los 36 módulos del servidor importaban `server-only`, aunque la documentación decía que todos | Que un componente del cliente importara por error código con secretos | Los 36 lo importan ahora | `server-only.test.ts` recorre la carpeta y falla si falta en uno |
| 2 | Sin `INTERNAL_SWEEP_SECRET`, los límites de peticiones cifraban las IPs con una clave pública | Con una copia de la tabla se podían recuperar las IPs | En producción nunca se usa la clave pública. Además, si la base no responde en 1,5 s, la petición sigue y no se bloquea el sitio | 3 pruebas de `rateLimitSecret`. También verifiqué que el secreto existe en Vercel |
| 3 | `pnpm sandbox` no fijaba `VERCEL_ENV` y, si lo detenías durante el arranque, dejaba el servidor vivo | Con llaves de producción en `.env.local`, el sandbox podría actuar sobre GitHub | Fija `VERCEL_ENV=development`, maneja SIGHUP, fuerza el cierre a los 5 s y no arranca la web si ya se está deteniendo | Prueba manual: 0 procesos y 0 puertos abiertos en los dos casos |
| 4 | El endpoint de contexto del runner respondía distinto (409 o 404) según si una ejecución existía | Un token de otro workflow podía averiguar qué ejecuciones existen | Responde 404 igual en los dos casos | Prueba nueva en `endpoints.test.ts` (roja antes del arreglo) |
| 5 | Una consulta que solo servía para el log podía convertir en error una petición que ya había funcionado | Respuestas 500 falsas y efectos esperando al sweeper | La consulta del log ya no puede fallar la petición, y el outbox se programa antes del log | Pruebas del control plane |

**El hallazgo más importante, para la parte pagada:**

- **El problema:** cada ejecución del modelo tenía un tope fijo de 1 USD y la fábrica corre 2 a
  la vez. Con 4,99 USD gastados podían arrancar dos ejecuciones y terminar en unos 7 USD.
- **La corrección:**
  - Ahora el control plane le pasa a cada ejecución su parte de lo que queda: lo que falta para
    el tope total y para el presupuesto del día, dividido entre las ejecuciones simultáneas, sin
    pasar nunca de 1 USD y redondeado hacia abajo al centavo.
  - El runner se lo pasa a Claude Code como `--max-budget-usd`. Si queda menos de un centavo, no
    llama al modelo.
  - Está en `runBudgetUsd` (`@shipyard/core`), con 5 pruebas, entre ellas una que prueba muchas
    combinaciones y confirma que nunca se pasa del tope.
  - Quedó documentado en el ADR-012.
- **También verifiqué la versión fijada de Claude Code (2.1.351):** acepta todas las opciones que
  usa el runner. `--max-turns` no aparece en `--help`, pero lo acepta: lo probé sin credenciales,
  y una opción inventada sí da error.

**No lo cambié, a propósito:** el comentario de la migración `20261224000100_rate_limits.sql`
nombra `/try` y los webhooks, que usan otro mecanismo. Esa migración ya está aplicada en producción
y una migración aplicada no se edita. Lo correcto está en `SECURITY.md` y en el código.

## Pruebas

| Batería | Antes (Fase 9) | Ahora |
| --- | --- | --- |
| Unitarias y de integración | 1.021 | **1.032** (+1 `server-only`, +3 secreto de rate limits, +5 `runBudgetUsd`, +1 presupuesto en el control plane, +1 presupuesto en el runner; ninguna borrada) |
| e2e (Chromium, WebKit y táctil) | 436 | **436/436 en 3 corridas seguidas**, dos veces: después de las correcciones de seguridad y después de los topes |
| Cobertura de `@shipyard/core` | 100 % | **100 %** (498/498 sentencias) |
| Formato, lint, tipos, knip, `pnpm audit` | ✅ | ✅ |
| CI del PR #30 (incluido Authorship) | — | ✅ |
| Autoría | — | Los 14 commits son tuyos, sin `Co-Authored-By` ni atribución |

## Decisión del historial de git (tuya)

- **Lo que pasa hoy:** un clon normal descarga **497 MB** (24 s). Unos 545 MB del historial son
  versiones viejas de las capturas visuales; las de hoy pesan 38 MB.
- **Lo que medí:** con `git clone --filter=blob:none` se descargan **65 MB** de historial
  (137 MB en total con los archivos, 19 s), sin reescribir nada.

| Opción | Qué se gana | Qué se pierde |
| --- | --- | --- |
| **A. No reescribir y poner en el README el clon parcial** (recomendada) | Cero riesgo: los SHA de los reportes, de Vercel y de `/api/health` siguen valiendo | Un `git clone` sin opciones sigue bajando ~500 MB |
| B. Reescribir con `git filter-repo` las capturas viejas | Un clon normal baja a ~80–100 MB | Cambian todos los SHA: los reportes citan commits que dejan de existir, y los PRs y deploys viejos apuntan a commits huérfanos. Hay que quitar la protección de `main` para el force-push. No se puede deshacer |

**Si eliges B, la protección se quita y se vuelve a poner así:**

1. En GitHub: **Settings → Rules → Rulesets → main → Enforcement status: Disabled → Save
   changes**.
2. Yo hago la reescritura y el `git push --force`.
3. En el mismo lugar: **Enforcement status: Active → Save changes**.
4. Verifico que la regla volvió a estar activa, con sus dos checks obligatorios (CI y Authorship).

## Parte pagada (pendiente de tu sí)

En el mensaje del chat te dejo el costo, los pasos y cómo se apaga. Cuando terminemos, completo
aquí los costos reales de cada job.
