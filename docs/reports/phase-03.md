# Reporte — Fase 3: Design system y app shell

## Resumen
Design system "Midnight Navy" (tokens de la sección 13 como fuente única en CSS y conectados a shadcn/ui), todos los componentes base y de dominio, el shell de la app (header glass sticky, footer, skip link, paleta ⌘K) y la página interna `/design` con cada componente y estado. Se verificó con axe, contraste, movimiento reducido y capturas responsive en Chromium y WebKit.

## Checklist de la DoD
- [x] axe sin violaciones en `/design` — `e2e/design.spec.ts` (tags wcag2a/2aa/21a/21aa/22aa) a 360, 768 y 1280 px, en Chromium y WebKit; también en `/`.
- [x] El test de contraste pasa — `src/lib/__tests__/contrast.test.ts` lee los valores reales de `globals.css`: 38 pares (texto y colores de estado ≥ 4.5:1 sobre las 4 superficies; foco ≥ 3:1; texto del botón sobre accent ≥ 4.5:1).
- [x] Movimiento reducido verificado — e2e con `reducedMotion: "reduce"`: los pulsos duran menos de 0.01 s, el "ping" se oculta y `motion` no anima los contadores (`useReducedMotion`).
- [x] Responsive desde 360 px con capturas — sin desbordamiento horizontal de la página en 360/768/1280; el pipeline pasa a vertical en móvil (verificado con `boundingBox`); el board hace scroll con snap dentro de su contenedor. Capturas: `docs/reports/assets/phase-03/design-{mobile-360,tablet-768,desktop-1280}.webp`.
- [x] Todo en verde — format, lint, typecheck, 394 tests unitarios, build, knip y 20 e2e (2 navegadores).

## Qué se construyó
- `src/app/globals.css` — tokens, mapeo a shadcn, utilidad `glass`, escala tipográfica, foco visible y reglas de movimiento reducido.
- `src/lib/` — `stages` (etiquetas, explicación de una línea por etapa, columnas del board, tonos), `pipeline` (estado del diagrama a partir de los jobs), `format`, `metric-format`, `contrast`, `tokens`, `view-models`, `nav`.
- `components/pipeline/` — `PipelineDiagram` (horizontal con el bucle "fail / changes · max N rounds" de Gate y Reviewers hacia Builder; vertical en móvil), `PipelineNode` (botones con `aria-pressed`, navegación con flechas y subchips de reviewers).
- `components/job/` — `JobCard`, `StageBadge`, `RiskBadge`, `VerdictChip` (icono + texto oculto, no solo color), `CostPill`, `SampleBadge`, `AuthorAvatar`, `Timeline`.
- `components/board/stage-column`, `components/metrics/` (`MetricTile`, `Sparkline`, `AnimatedNumber`), `components/states/` (`EmptyState`, `ErrorState`, skeletons), `components/artifact/` (`ArtifactViewer` con el Summary primero y el resto en `<details>`; Markdown en servidor con `rehype-sanitize` y luego Shiki).
- `components/layout/` — `SiteHeader` (glass), `SiteFooter`, `SkipLink`, `CommandPalette` (⌘K / Ctrl+K), `Logo`.
- `src/app/design/` — catálogo interno (`noindex`; en producción solo con `SHIPYARD_DESIGN_PAGE=1`).
- `playwright.config.ts` + `e2e/` — corre contra el build de producción; CI instala Chromium y WebKit y ejecuta e2e.

## Calidad
| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ |
| tests | ✅ 394 (web 51 · core 265 · db 67 · config 11) |
| build | ✅ |
| e2e / axe | ✅ 20/20 (Chromium + WebKit), 0 violaciones |
| knip | ✅ |

## Decisiones tomadas
- **`--text-faint` pasa de #5D6578 a #7F879A.** El valor original daba unos 3.2:1 sobre el fondo y no cumplía AA para texto. Es el mínimo en el mismo tono que da 4.5:1 sobre todas las superficies (la regla de contraste pesa más que el hex exacto).
- **Un solo tema oscuro**: quité `next-themes` del Toaster que genera shadcn.
- **Fuentes Geist locales** (paquete `geist`): `shadcn init` había agregado Geist de Google y lo revertí.
- **Avatar con iniciales** en lugar de la imagen de GitHub: evita peticiones a terceros (CSP más estricta) y no se rompe con autores de muestra.
- **Navegación solo con páginas que existen** (`typedRoutes`): las demás se agregan en la Fase 4 conforme se construyen.
- **Movimiento**: los nodos activos laten con CSS; los contadores animan con `motion`; el `layout` animado entre columnas se hace en el board de la Fase 4.
- Nodos del pipeline: el nombre accesible sale del texto visible y la explicación va en `aria-describedby` (WCAG 2.5.3).
- `components/ui/**` es código generado por shadcn: knip ignora sus exports sin usar. Borré los que no se usan (badge, separator, table).

## Problemas encontrados y cómo se resolvieron
- **Bug del `CommandDialog` generado por shadcn 4.24**: el título quedaba fuera de `DialogContent` (el diálogo no tenía nombre accesible) y los hijos no estaban envueltos en `<Command>`, así que la paleta lanzaba `Cannot read properties of undefined (reading 'subscribe')` al abrirse. Lo detectó el e2e: moví el título adentro y envolví la paleta en `<Command>`.
- axe `label-content-name-mismatch` en los nodos del pipeline: corregido como se describe arriba.
- Un Server Component pasaba una función a un Client Component (`MetricTile` → `AnimatedNumber`): ahora pasa el nombre del formato.
- WebKit no enfoca enlaces con Tab por defecto: el test usa Option+Tab, como haría un usuario de Safari.

## Pasos manuales que hizo Jeremy
Ninguno.

## Próxima fase
Fase 4: las páginas públicas (Overview, Board, Job, Replay, Architecture) leyendo del seed por Realtime. La conexión real a Supabase y la prueba manual de Realtime quedan para la lista final, porque requieren tu proyecto.
