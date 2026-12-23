# Reporte — Fase 8: Try it y Operator

## Resumen

Cualquier persona con cuenta de GitHub puede pedir uno de 6 cambios curados desde `/try` y
seguirlo en vivo. El operador (Jeremy) controla la fábrica desde `/operator`: kill switch,
concurrencia, presupuesto diario, tope total, efectos fallidos y webhooks recientes. Todo se probó
en producción con el cliente de modelo simulado: dos jobs reales llegaron a merge y el gasto real
fue de 0 USD. La fábrica quedó pausada.

## Checklist de la DoD

- [x] **Un usuario real crea un job desde `/try` y lo sigue en vivo.** Jeremy entró con GitHub,
      eligió "Clear completed tasks" y la App abrió el issue
      [#33](https://github.com/JeremyCoto/shipyard-playground/issues/33). Lo siguió sin recargar en
      [/jobs/033-clear-completed-tasks](https://shipyard-steel.vercel.app/jobs/033-clear-completed-tasks):
      Intake (ACCEPT) → Spec → Build (READY) → Gate (PASS) → reviews code, ui y ux (PASS) →
      Approver (APPROVE) → Merge checks (PASS) → **Merged** con el
      [PR #35](https://github.com/JeremyCoto/shipyard-playground/pull/35), en unos 6 minutos.
      En la base, `try_requests` tiene una fila `JeremyCoto · clear-completed · #33`, enlazada a su
      job.
- [x] **El segundo intento en 24 h se bloquea con un mensaje claro.** "Open the issue" quedó
      desactivado con "You already have a request from the last 24 hours. You can ask again from
      Dec 24, 2026, 22:52 UTC", y "Requests in the last 24 hours" mostró 1 of 20. El servidor también
      lo rechaza aunque se llame a la acción por fuera de la página (test "the 24 h limit" y
      "two concurrent clicks", con un advisory lock).
- [x] **El kill switch detiene jobs nuevos.** Con la fábrica pausada etiqueté el issue
      [#32](https://github.com/JeremyCoto/shipyard-playground/issues/32): quedó en `queued` con 0
      agent runs y el comentario "The factory is paused, so this issue is queued until an operator
      resumes it." Al hacer clic en **Resume the factory**, el panel respondió "Saved. 1 queued job(s)
      started." y #32 llegó a merge con el
      [PR #34](https://github.com/JeremyCoto/shipyard-playground/pull/34). Al final Jeremy volvió a
      pausar: `factory_settings.paused = true`, `updated_by = operator:JeremyCoto`, y `/api/health`
      responde `"paused":true`.
- [x] **Un usuario que no es operador no accede a `/operator` ni a sus server actions.** Probado
      sin crear otra cuenta, con tests en cada capa:
  - Página: una cuenta que no es operador ve "Only the operator can open this page", sin ningún
    control, y el estado de la fábrica ni siquiera se lee (`operatorSnapshot` nunca se llama). Lo
    mismo para un visitante sin sesión y para un deployment que no actúa. 3 tests en
    `apps/web/src/app/operator/__tests__/page.test.tsx`.
  - Server actions: `updateSetting` y `retryDead` responden "Only the operator can do this." a
    quien no tenga sesión, a quien no sea operador y a un deployment que no actúa, sin llamar al
    servicio. 5 tests en `apps/web/src/app/operator/__tests__/actions.test.ts`.
  - Identidad: el operador se compara por su id numérico de GitHub. Si alguien usa el login
    "JeremyCoto" con otro id, queda fuera, y si GitHub no responde, el acceso se niega. 5 tests en
    `apps/web/src/server/auth/__tests__/operator.test.ts`.
  - e2e: `/operator` sin sesión no muestra controles y tiene `noindex`; `robots.txt` excluye
    `/operator` y `/auth/`.
- [x] **Todo en verde.** Ver la tabla de Calidad.

## Verificación en producción, sin duplicados y sin gasto

| Qué                       | Resultado                                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Jobs #32 y #33            | `merged`, ronda 1, PR #34 y PR #35 mergeados por `app/shipyard-factory-jc`, issues cerrados           |
| Agent runs                | #32: 9 y #33: 10, todos `succeeded`, modelo `simulated` (el gate no usa modelo), $0.00                |
| Comentarios en GitHub     | Un solo comentario por marcador en #32, #33, #34 y #35 (queued, merged, preview): cero duplicados     |
| Outbox                    | 340 efectos `done`, 0 pendientes, 0 muertos, ninguna clave de idempotencia repetida                   |
| Webhooks (últimas 3 h)    | 8 `processed` y 123 `ignored` (eventos que la fábrica no usa), 0 `failed`                             |
| Gasto real                | $0.00 en los 141 agent runs de los 15 jobs reales                                                     |
| Cliente de modelo         | `fake`: el playground no tiene la variable `SHIPYARD_MODEL_CLIENT` ni el secret `ANTHROPIC_API_KEY`   |
| Fábrica al final          | Pausada, concurrencia 2, presupuesto diario $5.00, tope total $5.00                                   |

Los datos de muestra suman 6.26 USD en `agent_runs`, pero el presupuesto y los KPIs los excluyen
(`is_sample = false` en las consultas de gasto). Por eso el tope total sigue en $0.00 de $5.00.

## Qué se construyó

- `packages/db/src/repositories/try-requests.ts`: pedidos de Try it con advisory lock, conteos
  por cuenta y por día, y enlace al job cuando llega el webhook.
- `packages/github/src/services.ts`: `accountIdOf` (login → id numérico) y `closeIssue`.
- `apps/web/src/proxy.ts`: refresca la sesión de Supabase solo en `/try` y `/operator`.
- `apps/web/src/app/auth/`: callback del login (vuelve solo a rutas fijas) y acciones de entrar y
  salir (el redirect se sigue solo si apunta al Supabase del proyecto).
- `apps/web/src/server/auth/`: cliente de servidor, identidad de GitHub validada con Zod,
  `getViewer()` con `getUser()` y la verificación del operador por id.
- `apps/web/src/lib/try/templates.ts`: los 6 pedidos curados y los límites (24 h por cuenta, 20
  por día).
- `apps/web/src/server/try/`: servicio de pedidos (límites en una transacción, la App abre el
  issue y lo etiqueta, y devuelve el intento si GitHub falla) y datos de la página.
- `apps/web/src/server/factory/webhooks.ts`: confía en el label puesto por el bot de la propia App
  y enlaza el pedido con su job.
- `apps/web/src/server/operator/`: estado de la fábrica, cambios de ajustes validados con Zod,
  reintento de efectos muertos y el control de acceso.
- `apps/web/src/app/try/` y `apps/web/src/app/operator/`: las dos páginas y sus server actions.
- `apps/web/src/components/{auth,try,operator}/`: panel de login, barra de sesión, formulario,
  estado del pedido, kill switch, ajustes numéricos y tablas.
- Navegación: "Try it" en el sidebar y en ⌘K, `/try` en el sitemap, `/operator` y `/auth/`
  excluidos en `robots.txt`.
- `docs/adr/016-try-it-and-operator-access.md` y `docs/USAGE.md` (secciones Try it y Operator).

## Calidad

| Check                    | Resultado                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| format, lint             | ✅ 0 errores, 0 warnings                                                                     |
| typecheck                | ✅ 6/6 paquetes                                                                              |
| tests unitarios          | ✅ 949 (antes 897, +52): core 274 (100% de cobertura), db 156, github 60, runner 69, web 390 |
| build                    | ✅ con `/try`, `/operator`, `/auth/callback` y el proxy                                      |
| knip                     | ✅ sin código muerto                                                                         |
| e2e                      | ✅ 342/342 en 3 corridas seguidas (antes 310), Chromium y WebKit, 0 flaky                    |
| axe                      | ✅ sin violaciones en `/try` y `/operator`                                                   |
| Lighthouse (build prod.) | ✅ `/try` 100/100/100/100 · `/board` 100/100/100/100 · CLS 0                                 |
| Lighthouse `/operator`   | 100/100/100 y SEO 63 a propósito: es una consola privada con `noindex`                       |
| CI del PR #18 y deploy   | ✅ verde, producción en `64606bb`                                                            |

Ningún test se borró en esta fase.

## Decisiones tomadas

- **Solo pedidos curados** (ADR-011 y ADR-016): el formulario envía un id de plantilla validado y
  nada de lo que el visitante escribe llega a un agente.
- **Límites dentro de una transacción con advisory lock**, para que dos clics simultáneos cuenten
  como uno.
- **La App abre el issue y pone el label en una segunda llamada**, para que GitHub envíe el mismo
  webhook `labeled` que con un mantenedor. El webhook confía en ese label solo si el emisor es de
  tipo `Bot` con el login exacto de la App.
- **El operador se compara por id numérico**, no por login, y el acceso se niega si GitHub no
  responde.
- **La prueba del kill switch fue primero**, con la fábrica pausada, para que al reanudar el job en
  cola probara también que Resume lo admite, sin dejar nada colgado.
- **`/operator` fuera de los buscadores**, aunque eso baje su nota de SEO en Lighthouse.

## Problemas encontrados y cómo se resolvieron

- El proveedor de GitHub en Supabase aparecía desactivado (`provider is not enabled`). Jeremy lo
  volvió a guardar y se verificó el flujo completo hasta la pantalla de GitHub.
- Dos asserts de e2e eran ambiguos: Next.js agrega su propio `role=alert`, y "Kill switch" aparece
  en la descripción de la página. Se precisaron con el texto exacto y con los controles reales.
- El primer render de las capturas de Linux en CI se canceló porque el mirror de paquetes de
  Ubuntu estaba muy lento. Al repetirlo pasó, sin cambios en el código.
- Un push con 108 capturas se cortó por la red. Se reintentó con un buffer mayor y se confirmó
  que el remoto quedó en el mismo commit.

## Pasos manuales que hizo Jeremy

1. Creó la OAuth App de GitHub y activó el proveedor GitHub en Supabase (Client ID y Secret).
2. Configuró la Site URL y las Redirect URLs (producción y `localhost:3200`), y borró el client
   secret viejo.
3. Entró con GitHub en producción, reanudó la fábrica, hizo el pedido #33, comprobó el bloqueo del
   segundo pedido, siguió el job en vivo y volvió a pausar.

## Próxima fase

Fase 8.D (layout fluido sin huecos en todas las vistas y tamaños) y después la Fase 9 (hardening:
CSP, rate limits, runbooks, logging con correlación y Lighthouse en producción). No requieren pasos
tuyos ni gasto.
