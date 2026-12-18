# Reporte — Fase 6.D: Overview premium y paleta grafito

## Resumen
El hero del Overview se rediseñó en una grilla de 12 columnas. A la izquierda queda la declaración y a la derecha el nuevo **Pipeline line**, en vivo. Debajo, una franja de 4 métricas con números de 22 px en peso 500. Todo el producto pasó a una paleta grafito: las etapas ya no tienen color y su estado se lee por la forma del glifo. Solo quedan dos colores semánticos, el verde de Live y un rojo apagado para fallos reales y Needs human bloqueante.

## Checklist de la DoD
- [x] Etapas sin color en Board, Pipeline, Job, Replay, ⌘K y toasts — `src/__tests__/graphite.test.ts` falla ante cualquier hue de Tailwind, cualquier hex fuera de `globals.css`/`palette.ts`, cualquier utilidad retirada (`accent`, `success`, `warning`, `merged`) y cualquier uso de `live` fuera de sus dos componentes.
- [x] Estado por forma — `StatusGlyph`: punto con pulso suave (activo), anillo (en cola), check (hecho), x (fallido), flecha de vuelta (cambios).
- [x] Sin glow azul — el fondo usa como máximo un radial blanco al 3.5 % arriba a la izquierda.
- [x] Hero en grilla de 12 columnas, máx. 1200 px de contenido — eyebrow mono 12 px con tracking 0.08em y punto verde solo con Realtime conectado; titular 52/56 en peso 600 con −0.025em y `text-wrap: balance`; párrafo 17/28 con máx. 56ch; CTAs de 40 px con radio 10 y 12 px de separación.
- [x] Pipeline line — 7 nodos, un punto por job activo que se desliza con un spring de 400 ms (sin animación con reduced motion), tooltip `#908 Add keyboard shortcuts · Review · 10m`, clic que abre el job, fila "Last move" con `aria-live="polite"` y estado vacío honesto: "No jobs in flight · Label an issue with factory to start".
- [x] Franja de métricas — In flight / Waiting on a person / Merged / Spend (`$0.00 of $5`, tope **total**). Etiqueta de 13 px, número de 22 px en peso 500 con `tabular-nums`, crossfade de 150 ms y divisores hairline.
- [x] Conteos iguales a los del Board — unit `overview-line.test.ts` (paridad con `BOARD_COLUMNS` para cada etapa) y e2e "the line's numbers match the board's columns".
- [x] Responsive — tablet: una columna y métricas 2×2. Móvil: titular 34/40, CTAs apilados de 44 px y la línea convertida en 7 filas horizontales. **Ningún texto vertical.**
- [x] CLS 0 — el skeleton reserva la altura exacta de la línea y de la franja. Lighthouse midió 0.000 en todas las páginas.
- [x] Realtime e2e (`e2e:live`) — el snippet mueve #908 de Review a Approve, el punto cambia de nodo, "Last move" se actualiza y la página no se recarga.
- [x] axe sin violaciones (parte de la suite e2e, en cada página).
- [x] Lighthouse 100/100/100/100 — ver la tabla de Calidad.
- [x] Líneas base visuales a 375, 768, 1280 y 1440 px en Chromium y WebKit, para macOS y Linux (CI).
- [x] Capturas de antes y después en `docs/reports/assets/phase-06-overview/`.

## Qué se construyó
- `src/lib/overview-line.ts`: los nodos de la línea, qué etapa cae en qué nodo, los puntos, los conteos, las 4 métricas y el formato de Spend.
- `src/lib/live-status.ts`: el estado de la conexión Realtime, compartido con el eyebrow.
- `src/components/overview/pipeline-line.tsx`: la línea, los puntos con `layoutId`, la lista móvil y "Last move".
- `src/components/overview/line-now.tsx`: lectura en el servidor de jobs y gasto, con su skeleton.
- `src/components/overview/metrics-strip.tsx` y `crossfade-value.tsx`: la franja y su crossfade.
- `src/components/overview/live-dot.tsx`: el punto del eyebrow.
- `src/components/job/status-glyph.tsx`: el glifo de estado de todo el producto.
- `src/server/dashboard.ts` → `getSpend()`: gasto acumulado contra el tope total.
- `src/__tests__/graphite.test.ts`: la guardia de la paleta.
- Se eliminó `line-summary.tsx` ("At a glance"), que repetía los datos de la línea.

## Colores reemplazados
| Antes | Ahora |
|---|---|
| `--accent: #4c8dff` (azul) | Retirado. El foco usa `--focus: #d4d4d4` y los enlaces, texto con subrayado hairline. |
| `--success`, `--warning`, `--merged` | Retirados. Los estados se distinguen por glifo y opacidad. |
| `text-accent` ×10, `bg-accent` ×9, `border-accent*` ×5, `ring-accent*` ×2, `outline-accent` ×2, `fill/stroke-accent` ×3, `accent-accent` ×3 | `text-text`, `bg-text`, `border-(--hairline-strong)`, `ring-focus`, `outline-focus`, `fill-text/stroke-text`, `accent-(--text-muted)` |
| `text-warning` ×5, `bg-warning` ×2, `border-warning/*` ×5 | Tonos neutros. Needs human usa `danger`, que solo aparece cuando hay una persona bloqueada. |
| `bg-success` ×4, `border-success*` ×4, `text-success` | `bg-live` solo en el indicador Live. En lo demás, check neutro. |
| `bg-merged` ×2, `text-merged`, `border-merged/*` ×2 | Check neutro en `text-text-muted`. |
| Glow azul del hero | Radial blanco al 3.5 % arriba a la izquierda. |
| `theme-color` e ícono azules | `PALETTE.bg` y un ícono neutro. |
| — | `--danger: #d4736d`, un rojo apagado que mantiene AA incluso sobre su propio tinte del 6 %. |

## Calidad
| Check | Resultado |
|---|---|
| Prettier · lint · typecheck · knip | ✅ 0 errores, 0 warnings |
| Tests unitarios | ✅ 792 (core 265 · db 152 · web 260 · github 53 · runner 51 · config 11) |
| e2e en Chromium, WebKit y los dos perfiles táctiles | ✅ **268/268 en 3 corridas seguidas**, sin intermitencias |
| Build de producción | ✅ |
| Lighthouse (`pnpm preview:prod`), 2 corridas por página | ✅ 100/100/100/100 en `/`, `/board`, `/jobs/…`, `/replay`, `/architecture` y `/docs/usage`; CLS 0.000; LCP de 0.76–0.91 s |
| Realtime en vivo contra producción (`e2e:live`) | ✅ 2/2; las muestras se restauran antes y después |
| CI del PR y deploy de producción | ✅ verde; producción sirve la versión `154daf4` |
| Commits | ✅ 8, solo a nombre de Jeremy, sin atribución |

## Decisiones tomadas
- **El rojo es `#d4736d` y no `#d06a64`.** El primero no alcanzaba 4.5:1 sobre su propio tinte.
- **Se quitó la banda "The line right now" del Overview.** Duplicaba la nueva línea, y la regla es no mostrar el mismo dato dos veces. El diagrama completo sigue en el Board.
- **El Overview usa container queries, no breakpoints de viewport.** A 768 px el sidebar ocupa ancho y los breakpoints dejaban 40 px de desborde.
- **El Overview respeta `?samples=1`, igual que el Board.** En producción las muestras están ocultas por defecto.
- **Cuatro tokens tipográficos nuevos (`hero`, `hero-sm`, `lead`, `figure`)** en lugar de tamaños arbitrarios, porque el test de escala los prohíbe.
- **Las animaciones de entrada al cargar se eliminaron**, en los contadores del pipeline y en el paso de la secuencia de Architecture. Retrasaban el Speed Index (Replay bajaba a 98–99) y la regla dice no animar la carga solo por adornar. Siguen animándose cuando el valor cambia.
- **Los anchos de las líneas base visuales cambiaron** de 1440/1024/390 a 1440/1280/768/375, como pide la fase.

## Problemas encontrados y cómo se resolvieron
- **Los números de la franja salían a 16 px en vez de 22 px.** El helper de clases no conocía los tamaños nuevos y descartaba `text-figure` al juntarlo con un color. Se registraron los tamaños, y una prueba nueva verifica que el helper conozca **todos** los tamaños de `globals.css`; esa prueba falla sin el arreglo. Además, un e2e verifica los 22 px y el peso 500 en el navegador.
- **El enlace de "Last move" medía 43 px en pantallas táctiles** (el borde superior le quitaba 1 px). Ahora mide 44.
- **Los lectores de pantalla leían "No jobs in flight" mientras había jobs.** Ahora el texto queda oculto de verdad.
- **Los nombres de las paradas se anunciaban como "Intake : 0 jobs"** y las listas vacías se anunciaban. Se corrigieron con `aria-label` y elementos `aria-hidden`.
- **"Spec writer" se cortaba en los nodos del Board.** Se ajustó el tamaño del glifo.
- **`e2e:live` fallaba contra producción en la prueba del board.** Producción ya tiene jobs reales, así que oculta las muestras por defecto, y la prueba abría `/board` sin `?samples=1`. Corregido; las dos pruebas en vivo pasan contra https://shipyard-steel.vercel.app: #908 pasa de Review a Approve en el board y su punto se desliza en el Overview, sin recargar.
- **Quedaba un hueco bajo la lista móvil cuando había jobs.** El texto vacío ya no reserva espacio en el diseño apilado.

## Ajuste tras la revisión de Jeremy: colores de vuelta en el flujo
Jeremy pidió que el grafito no fuera literal: que el pipeline recuperara sus colores y que las flechas en movimiento de Architecture fueran violetas. La interfaz sigue en grafito (enlaces, botones, foco, superficies, riesgo y el hero), y el color vuelve solo a lo que representa trabajo en movimiento:

| Dónde | Color |
|---|---|
| Etapa activa (nodos del pipeline, chips, puntos del sidebar y de la línea del Overview) | Azul `--active: #4c8dff` |
| Etapa o check que pasó | Verde `--success: #3fb950` |
| Cambios pedidos y el flujo de vuelta al builder | Ámbar `--warning: #d9a23a` |
| Merged / Done | Violeta claro `--merged: #a78bfa` |
| Needs human y fallos | Rojo `--danger: #f2555a` (el de antes) |
| Flechas en movimiento, conexiones activas y plano de control en Architecture | Violeta `--flow: #8b5cf6` |

- Los glifos de estado se mantienen, así que el estado nunca depende solo del color (WCAG 1.4.1).
- `graphite.test.ts` ahora protege las dos cosas: la interfaz no puede usar estos colores, los tonos de etapa solo viven en los archivos del pipeline y de las etapas, y el violeta solo en Architecture.
- El test de contraste cubre los tonos nuevos (AA como texto, incluso sobre su tinte) y el violeta (≥ 3:1 como trazo).
- Batería: lint, typecheck, 302 tests web (más los de los paquetes), knip, build y e2e 268/268 en 3 corridas seguidas. Las líneas base visuales se regeneraron para macOS y Linux.

## Pasos manuales que hizo Jeremy
Ninguno en esta fase.

## Próxima fase
Fase 6.E: estudio de referencia con REA, auditoría de todas las vistas, interacciones por vista y WCAG 2.2 AA. Después, la Fase 7.
