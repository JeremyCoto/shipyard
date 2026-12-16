# Reporte — Fase 6: Playground y factory kit; intake en vivo

> **Estado: EN PAUSA (Fase 6 incompleta).** Pausada a pedido de Jeremy el 2026-12-16.
> La sección "Punto exacto de la pausa" dice dónde retomar.

## Resumen
Ya están construidos el execution plane (runner CLI, cliente de modelo simulado y el de Claude, factory kit) y la app "Focus" del playground, con el kit instalado y `main` protegido. Falta el CI verde del PR #2, el merge, y las tres pruebas de intake en vivo.

## Corrección previa: tope de gasto TOTAL de 5 USD
- Migración `20261217000100_total_budget.sql`: columna `factory_settings.total_budget_usd`, con valor por defecto 5.
- `spendTotal()` suma el costo de **todos** los runs reales de siempre, sin contar las muestras.
- La admisión y el despacho bloquean con `spend_cap` al llegar al tope, aunque el tope diario sea mayor.
- Prueba: `apps/web/src/server/factory/__tests__/budget.test.ts`. Con 4.99 USD admite; con 5.00 USD bloquea aunque el tope diario sea 1000; un builder en curso queda retenido; el gate nunca se retiene.
- Prueba de la base de datos: el test "total spend" en `packages/db/src/repositories.test.ts`. Un run de hace 400 días cuenta; las muestras y los runs sin terminar no.
- En producción: `paused = true`, `total_budget_usd = 5.00`, gasto real 0 USD. Mergeado a `main` en el PR #1, con CI verde.

## Checklist de la DoD
- [x] `packages/runner`: CLI `start`, `context`, `agent`, `gate`, `complete` y `fail`, empaquetado en `factory-kit/factory/runner.mjs` y con el token OIDC de Actions — 45 tests.
- [x] Cliente simulado (`SHIPYARD_MODEL_CLIENT=fake`, el valor por defecto): no llama a ningún modelo y cuesta 0 USD. Sus artefactos pasan los parsers de core. Se cambia por Claude con una sola variable.
- [x] Factory kit: `factory.yml` (un job por rol con el mínimo de permisos y sin interpolar inputs en el shell), `checks.sh`, `config.json` (Sonnet para spec y builder; validado), los 8 prompts e `install.sh`.
- [x] Playground "Focus" con tests (29), `AGENTS.md`, CI verde en `main` y el kit instalado.
- [x] Branch protection en `main` del playground: PR obligatorio + checks `Lint · typecheck · test · build` (app 15368) y `shipyard/gate` (app 6243461).
- [ ] CI verde del PR #2 (shipyard) y merge a `main`.
- [ ] Intake en vivo con 3 issues (claro → ACCEPT, ambiguo → NEEDS-INFO y re-intake, malicioso → REJECT), comentarios sin duplicar, artefactos y costo visibles en el dashboard.
- [ ] Deploy del playground en Vercel con previews: pendiente de tu decisión (ver Decisiones pendientes).

## Qué se construyó
- `packages/github/src/services.ts`: `readIssueThread`, que lee el issue y solo las respuestas humanas, recortado.
- `apps/web/src/server/factory/runner.ts`: el contexto de cada run incluye el hilo del issue como dato no confiable (ADR-011).
- `packages/runner/src/`:
  - `env`, `http` (OIDC y reintentos), `context` (`issue.md` citado) y `steps`;
  - `gate` (checks.sh de la rama base y protected paths);
  - `clients/fake*` y `clients/claude`.
- `factory-kit/`: workflow, gate, config, runner, prompts, `install.sh` y README.
- `.github/workflows/ci.yml`: falla si el bundle del runner está desactualizado.

## Calidad
| Check | Resultado |
|---|---|
| format · lint · typecheck · knip · build | ✅ local |
| tests | ✅ 798 local (core 265 · db 151 · web 273 · runner 45 · github 53 · config 11) |
| CI del PR #2 | ❌ en el primer intento: Node se cayó con un error interno de V8 (`Check failed: jit_page.has_value()`, salida 133) en el paso de introspección de Drizzle. No es un error del código; es la primera vez en todo el historial. Re-ejecución en curso al pausar. |
| CI del playground | ✅ |

## Decisiones tomadas
- **Seguridad del gate:** el gate corre `checks.sh` desde la rama base, y el paso que ejecuta el código de la rama arranca sin las credenciales OIDC. El runner solo pide el token en los pasos que hablan con el control plane.
- **El approver simulado siempre escala:** escribe una nota de build en lugar del feature, así que una persona siempre decide.
- **Lint del bundle:** `runner.mjs` se excluye del lint y del formato del repo destino, porque es generado y ya se verifica en shipyard.

## Problemas encontrados y cómo se resolvieron
- El lint del playground analizaba el bundle generado: lo excluí y lo documenté en el kit.
- `actionlint` no se instaló, porque la descarga del binario fue bloqueada. El workflow quedó registrado como activo en GitHub, y la prueba en vivo lo valida.
- La prueba intermitente de touch-webkit (menú móvil) sigue sin causa raíz conocida. El CI ahora guarda las trazas de los intentos fallidos para diagnosticarla.

## Pasos manuales que hizo Jeremy
- Ninguno en esta fase todavía.

## Decisiones pendientes (te las pregunto al retomar)
1. **Despausar para las pruebas de intake:** con la fábrica pausada no se admite ningún job. Con el cliente simulado el costo es 0 USD. ¿Despausar temporalmente solo para las pruebas?
2. **Vercel para el playground:** la regla de alcance permite un solo deployment de Vercel. ¿Crear un segundo proyecto para los previews del playground, o no?

## Punto exacto de la pausa
- Repo `shipyard`, rama `feat/runner-and-kit`, PR #2. Todo commiteado.
- Paso en curso: re-ejecución del CI run `49933914899` por la caída de V8.
- **Siguiente paso exacto:**
  1. Ver el resultado de ese run. Si está verde, hacer merge (fast-forward) a `main`. Si la caída de V8 se repite, investigarla.
  2. Preguntarte las 2 decisiones pendientes.
  3. Correr las 3 pruebas de intake en vivo en el playground.
