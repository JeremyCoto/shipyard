# Reporte — Fase 9: Hardening, observabilidad y resiliencia

## Resumen

Shipyard quedó endurecido para estar abierto al público:

- **Navegador:** CSP con nonce por petición y encabezados de seguridad.
- **Abuso:** rate limits compartidos entre todas las instancias.
- **Trazabilidad:** logs correlacionados de punta a punta (webhook → job → agent run → ejecución de
  Actions → efecto).
- **Resiliencia:** si la base de datos se cae, la app sigue en pie.
- **Operación:** cinco runbooks y un ping diario contra la pausa del plan gratuito.
- **Repositorio:** una política de seguridad con evidencia, Dependabot como aviso y un check que
  exige que todos los commits sean tuyos.

Se probó de punta a punta en producción con el cliente simulado: el job #36 llegó a merge solo, el
gasto fue de 0 USD y la fábrica quedó pausada.

## Checklist de la DoD

- [x] **Encabezados de seguridad y CSP en producción.**
  - `content-security-policy` lleva un nonce nuevo en cada petición, con `'strict-dynamic'`.
    `connect-src` solo permite este origen y el proyecto de Supabase (`https` y `wss`, para
    Realtime). `form-action` solo permite este origen, Supabase y GitHub, por el inicio de sesión.
  - Los otros encabezados: `strict-transport-security` de 2 años, `x-content-type-options: nosniff`,
    `x-frame-options: DENY`, `referrer-policy`, `permissions-policy` y
    `cross-origin-opener-policy`.
  - Recorrí las 10 páginas en Chromium y WebKit con 0 errores de consola. El badge "Live" se
    conecta, y "Sign in with GitHub" llega a `github.com/login` sin ningún bloqueo de CSP.
- [x] **Rate limits.**
  - La tabla `rate_limits` y la función `hit_rate_limit()` cuentan por ventana fija dentro de
    Postgres, así que el conteo es el mismo en todas las instancias serverless.
  - Límites:

    | Dónde                  | Límite                |
    | ---------------------- | --------------------- |
    | búsqueda               | 60 por minuto         |
    | inicio de sesión       | 10 cada 10 minutos    |
    | callback de auth       | 20 cada 10 minutos    |
    | exportación de replays | 30 por minuto         |

  - Quien se pasa recibe un 429 o un mensaje claro en la página.
  - La IP solo se guarda como HMAC. El sweep borra las ventanas de más de un día.
  - En producción la migración la aplicó CI. La tabla tiene RLS y `anon` recibe 401. Al probarla
    registró las búsquedas, la exportación y el inicio de sesión.
- [x] **Logs correlacionados.** Cada línea lleva los ids que la conectan con la siguiente: la
      entrega del webhook (`requestId`, `deliveryId`), el job creado (`deliveryId`, `jobId`), el
      agent run (`jobId`, `agentRunId`, `githubRunId`) y el efecto del outbox (`outboxId`, `kind`,
      `jobId`). Lo prueban tests en `flow.test.ts` y `endpoints.test.ts`, y la tabla de
      `docs/runbooks/README.md` explica cómo seguir un job.
- [x] **Runbooks.** En `docs/runbooks/`, cada uno con síntoma, confirmación, arreglo y
      verificación:
  - webhooks que no llegan;
  - efectos muertos en el outbox;
  - presupuesto agotado;
  - rotación de llaves;
  - pausas del plan gratuito (Supabase tras 7 días sin uso y los schedules de GitHub tras 60 días).
- [x] **Ping diario.** `.github/workflows/keep-alive.yml` llama a `/api/health` todos los días.
      Corre sin permisos (`permissions: {}`), así que no puede tocar nada.
- [x] **Resiliencia ante una caída de la base.** Lo probé con una build apuntando a una base
      inexistente:
  - Las páginas con datos muestran el error con la marca de Shipyard dentro del layout completo,
    con navegación, y los contadores del sidebar en "–".
  - `/operator`, `/architecture` y la guía cargan normal.
  - "Try again" vuelve a pedir los datos (`retry`, estable desde Next 16.3).
  - `global-error.tsx` cubre el caso en que falle el layout raíz.
- [x] **Exportar replays.** `pnpm export:replay <slug>` guarda el replay de un job en
      `replays/<slug>.replay.json`, formato `shipyard.replay/v1`. Lo sirve
      `GET /api/replays/<slug>`, que responde 404 si el job no existe, 429 si alguien se pasa del
      límite y 503 si la base no responde. Probado contra producción con #36: "Saved #36 (9 steps,
      9 artifacts)".
- [x] **Las muestras siguen una sola regla** en todas las vistas y en el sitemap: se muestran solo
      mientras no hay jobs reales, salvo que se pidan.
- [x] **Política de seguridad con evidencia.**
  - [`SECURITY.md`](../../SECURITY.md) lista cada control con el archivo que lo aplica y el test
    que lo prueba. También declara los límites conocidos con honestidad.
  - Activé el reporte privado de vulnerabilidades del repositorio, que es al que remite el
    documento.
- [x] **Secretos y dependencias.**
  - `gitleaks` revisó todo el historial: ninguna fuga.
  - `pnpm audit`: sin vulnerabilidades conocidas. `esbuild` quedó fijado en 0.25.12 debajo de
    `drizzle-kit`.
- [x] **Recorrido completo en producción con el cliente simulado, a 0 USD.** El issue
      [#36](https://github.com/JeremyCoto/shipyard-playground/issues/36) recorrió Intake (ACCEPT)
      → Spec → Build (READY) → Gate (PASS) → reviews de código, UI y UX (PASS) → Approver (APPROVE)
      → Merge checks (PASS) → **Merged**, con el
      [PR #37](https://github.com/JeremyCoto/shipyard-playground/pull/37). Tardó 5 min 38 s.
      En la base y en GitHub:
  - 9 agent runs, todos con su `githubRunId` y con costo 0.
  - 20 efectos del outbox, todos `done`, ninguno repetido ni muerto.
  - 9 artefactos.
  - En el issue, 2 comentarios distintos ("picked this up" y "Merged"), sin duplicados. El issue
    se cerró y la rama `factory/036-…` se borró sola.
  - Gasto total real: **0.000000 USD**. Al terminar pausé la fábrica (`"paused":true`).
- [x] **Todo en verde.** Ver la tabla de Calidad.

## Calidad

| Check                      | Resultado |
| -------------------------- | --------- |
| format, lint               | ✅ 0 errores, 0 warnings |
| typecheck                  | ✅ 6/6 paquetes |
| tests unitarios            | ✅ 1021 (antes 983, +38): config 11, core 274, db 178, github 60, runner 69, web 429 |
| build                      | ✅ |
| knip                       | ✅ sin código muerto |
| e2e                        | ✅ 436/436 en 3 corridas seguidas con la CSP (antes 418), y otras 3 después de actualizar dependencias. Chromium, WebKit y táctil, 0 flaky |
| axe                        | ✅ sin violaciones en todas las páginas (dentro de la suite e2e) |
| Lighthouse en producción   | ✅ 100/100/100/100 y CLS 0 en las 10 páginas. `/operator` tiene SEO 63 a propósito, porque no se indexa |
| gitleaks / pnpm audit      | ✅ sin fugas / sin vulnerabilidades |
| CI y deploy                | ✅ PR #22 y #28 en verde, con **Authorship** incluido. Producción en `1013ea9` |

Ningún test se borró en esta fase.

## Decisiones tomadas

- **`upgrade-insecure-requests` solo sobre https.** WebKit no exceptúa `localhost`, y con esa
  directiva la build local de producción intentaba cargar sus assets por https y se quedaba sin
  estilos. En producción, que siempre es https, la directiva se envía.
- **Los rate limits fallan abiertos.** Si la base no puede contar, la petición pasa y queda un
  error en el log, para que una caída del contador no deje fuera a visitantes reales. Está
  declarado en `SECURITY.md`.
- **Dependabot como aviso, con commits tuyos** (tu elección).
  - El check **Authorship** rechaza cualquier PR con un commit que no sea tuyo o que lleve una
    línea de co-autor. Lo probé contra PRs reales: en un PR tuyo no marcó nada, y en el
    playground marcó los 2 commits del bot.
  - Un ruleset en `main` exige los checks "Lint · typecheck · test · build" y "Authorship", y
    prohíbe borrar la rama y reescribir su historial.
- **Avisos de Dependabot resueltos:**
  - #23, 17 actualizaciones minor y patch (Next 16.5.3, Playwright 1.66.1 y otras): aplicadas en un commit tuyo, verificando antes que cada versión existe en npm. Tal como venía, el PR del bot **fallaba en lint**, y además el lockfile tuvo que deduplicarse (ver Problemas).
  - #25, `@types/node` 26: rechazado. Los tipos siguen al runtime, Node 24.
  - #24, `@eslint/js` 10: rechazado. ESLint sigue en 9, y las dos majors se suben juntas cuando se
    planifique.
  - Esas majors quedaron ignoradas en `dependabot.yml`, para que no vuelvan a proponerse una por
    una.
- **El replay player recibe solo los 7 campos de cada run que usa**, en lugar de filas completas.
  La exportación usa la misma forma.

## Problemas encontrados y cómo se resolvieron

- **WebKit sin estilos con la CSP nueva** (unos 170 tests e2e): era `upgrade-insecure-requests`
  sobre http. Se envía solo sobre https, con su test.
- **Las capturas locales de WebKit se guardaron rotas** en esa primera corrida fallida. Las borré
  y las regeneré: 160 de 160 pasan.
- **Con la base caída, todas las páginas mostraban la pantalla blanca de Next.** El sidebar del
  layout raíz lanzaba un error. Ahora atrapa el fallo y muestra "–", y cada página explica la
  caída dentro del layout.
- **`.gitignore` ignoraba `src/app/api/replays/`** por la regla `replays/`. La regla quedó
  anclada como `/replays/`.
- **Lighthouse bajó Best Practices a 96 en producción**, aunque la consola no mostraba nada.
  - La causa: Zod prueba `new Function` una vez para decidir si compila sus validadores, la CSP
    lo bloquea (como debe) y Chrome lo reporta en el panel Issues.
  - El arreglo: la paleta de búsqueda valida sin compilar (`z.config({ jitless: true })`, la
    opción documentada de Zod para entornos sin `eval`).
  - El tour de navegación ahora falla con cualquier issue de CSP que reporte Chromium. Lo verifiqué
    primero en rojo contra la build anterior y después en verde.
- **Las 17 actualizaciones de #23 rompían ESLint** ("Cannot redefine plugin @typescript-eslint").
  `eslint-config-next` acepta `typescript-eslint ^8.56.0` y el lockfile le mantenía la 8.75.0,
  mientras el catálogo pasaba a la 8.76.0: dos copias del mismo plugin. Con `pnpm dedupe` quedó
  una sola versión. El PR del bot también fallaba en lint en CI, así que nunca habría sido seguro
  mergearlo tal cual.
- **Una corrida de Lighthouse dio Performance 99 en `/`** por el Speed Index. Al repetirla tres
  veces dio 100 en las tres, así que era ruido de la medición.
- **Aviso `DEP0169` (`url.parse`) al correr pnpm.** Viene del propio `pnpm.cjs` de pnpm 10.11.0,
  no del código de Shipyard.

## Pasos manuales

Ninguno en esta fase.

Recordatorio: el archivo `shipyard-factory-jc.2026-12-15.private-key.pem` sigue en tu carpeta
Descargas. Muévelo a la Papelera y vacíala; producción no lo necesita.

## Próxima fase

Fase 10, el cierre:

1. README final, con diagrama, métricas reales y un GIF.
2. Caso de estudio y guion de demo.
3. Revisión final del código y escaneo de secretos.
4. Borrar `SUPABASE_ACCESS_TOKEN` de `.env.local`.
5. **Al final, la parte pagada.** Antes te digo exactamente qué pagar y cuánto costaría, y espero tu
   sí.
