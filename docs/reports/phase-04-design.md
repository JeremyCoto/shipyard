# Reporte — Fase 4.5: Refinamiento de diseño estilo Apple

## Resumen

Pulido visual completo sobre la paleta Graphite sin cambiar colores, estructura ni funcionalidad:
escala tipográfica y de espaciado en tokens, radios 10/14/20, bordes hairline, sombras suaves,
glass solo en topbar, sidebar, ⌘K y toasts, movimiento de 150–300 ms con press 0.98, íconos a
trazo 1.5 y objetivos táctiles de 44 px. Se corrigieron los cuatro puntos pedidos, se añadieron
las páginas internas de documentación y la navegación se volvió instantánea con prefetch por
intención. Lighthouse queda en 100 en las cuatro categorías en las 9 páginas, 3 corridas cada una.

## Checklist

- [x] Paleta Graphite intacta; solo opacidades y sombras ajustadas — `contrast.test.ts` verifica
      los pares de texto/fondo y, además, escanea el código y comprueba que todo badge teñido
      (`bg-<tono>/N` + `text-<tono>`) cumpla 4.5:1 sobre cada superficie.
- [x] Estructura y funcionalidad sin regresiones — Realtime, filtros, ⌘K, ⌘B, sidebar plegable y
      menú móvil cubiertos por `shell.spec.ts`, `pages.spec.ts` y `navigation.spec.ts`.
- [x] Tipografía Geist en tokens (`text-display`…`text-caption`), títulos 600 con tracking
      negativo, cuerpo 15 px / 1.5, `tabular-nums` en números — guarda de escala en
      `src/__tests__/design-scale.test.ts` (ninguna clase de tamaño o espaciado fuera de la escala).
- [x] Grid 4/8 px, radios 10/14/20, hairlines y sombras suaves — tokens en `globals.css`.
- [x] Glass solo en topbar, sidebar, ⌘K y toasts.
- [x] Movimiento 150–300 ms con easing tipo spring, press 0.98 (`pressable`), `prefers-reduced-motion`
      respetado (`design.spec.ts`).
- [x] lucide a trazo 1.5 en todo el sitio; objetivos táctiles ≥ 44 px — `touch.spec.ts` en Pixel 7
      (Chromium) y en iPhone 14 (WebKit).
- [x] #905 muestra el badge **Needs info** en el board — `cardStageBadge()` (también Merging,
      Merged y Rejected cuando su columna no lo dice).
- [x] Chips coherentes con la etapa — la causa real era la prueba de Realtime: movía #908 a
      Approve con dos revisores aún en `running`. Ahora `supabase/snippets/realtime-demo.sql`
      cierra esas revisiones como lo haría el orquestador (veredicto, artefacto y costo) y luego
      transiciona, en una sola transacción. `realtime-demo.test.ts` prueba que el seed solo tiene
      runs abiertos del rol que su etapa espera, que la demo deja #908 sin runs abiertos y que no
      se puede correr dos veces.
- [x] KPIs sin datos reales — estado vacío "No real jobs yet" con lo que medirá cada métrica y
      el botón **Watch a replay**.
- [x] Resources — **Usage guide** y **Decision records** son páginas internas (`/docs/usage`,
      `/docs/decisions`, `/docs/decisions/[slug]`) generadas desde `docs/GUIDE.md` y `docs/adr/`;
      **Source code** aparece deshabilitado con "Available when the repo is public" hasta que se
      defina `NEXT_PUBLIC_SOURCE_URL` (solo acepta `https://github.com/JeremyCoto/shipyard`). Cero
      enlaces a repositorios de terceros; el crédito a ZazenCodes y Wyder está solo en el README y
      en Architecture.
- [x] Revisión página por página (Overview, Board, Job, Replay, Architecture, Docs, ⌘K, 404) a
      1440, 1024, 768, 390 y 320 px — 0 px de desborde horizontal; capturas en
      `docs/reports/assets/phase-04-design/{before,after}/`.
- [x] 404 reales — `/jobs/nope`, `/replay/nope`, `/docs/decisions/nope` y `/nope` responden 404.
- [x] Rendimiento — Lighthouse 100/100/100/100 en las 9 páginas × 3 corridas, LCP 753–907 ms,
      CLS 0, TBT ≤ 8 ms (tabla abajo).
- [x] Navegación < 200 ms — `navigation.spec.ts` hace clic en cada ítem del sidebar, cada etapa
      del pipeline y cada tarjeta, y mide en la página el tiempo hasta que el contenido es visible;
      además: cero errores de consola, axe sin violaciones y 0 px de desborde en cada paso.
- [x] Regresión visual — 60 líneas base (9 páginas + ⌘K × 1440/1024/390 × Chromium/WebKit).
- [x] SEO — sitemap válido con 33 URLs canónicas, `robots.txt`, título, descripción y Open Graph
      en cada página, y JSON-LD de Schema.org en el Overview.
- [x] `docs/USAGE.md` en español con arranque, recorrido por página, prueba de Realtime, guion de
      demo de 3 minutos y estado por fase.

## Qué se construyó

- `src/app/globals.css` — tokens de tipo, radios, sombras, glass, `pressable`, `touch-target`,
  estilos de Markdown (`.doc-md`, `.artifact-md`).
- `src/lib/utils.ts` — `cn` configurado con los grupos de tamaño y sombra propios, para que
  `tailwind-merge` no descarte clases de la escala.
- `src/components/layout/intent-link.tsx` — enlace que precarga la página completa al primer
  hover, foco o toque.
- `src/components/layout/{source-link,sidebar-resources}.tsx` — enlaces a recursos y al código.
- `src/components/metrics/{metrics-empty,metric-definitions}.ts(x)` — estado vacío de KPIs.
- `src/components/replay/replay-view.tsx` — cuerpo compartido de `/replay` y `/replay/[slug]`.
- `src/components/board/board-body-skeleton.tsx` — skeleton del board en `Suspense`.
- `src/app/docs/**`, `src/components/docs/**`, `src/content/**`, `scripts/gen-docs.mts` — docs
  internos generados en build y verificados por un test de frescura.
- `supabase/snippets/realtime-demo.sql` + `packages/db/src/realtime-demo.test.ts`.
- `src/lib/structured-data.ts` + `src/components/seo/json-ld.tsx` — identidad Schema.org del sitio.
- `src/app/sitemap.ts` — sitemap con todas las URLs canónicas.
- `e2e/{visual,navigation,touch}.spec.ts` y el fixture de `helpers.ts`.
- `docs/GUIDE.md` (guía pública en inglés), `docs/USAGE.md` (español), README con créditos.

## Calidad

| Check                                      | Resultado                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------- |
| format · lint · typecheck                  | ✅ 0 errores, 0 warnings                                               |
| unit                                       | ✅ 588 (core 265 · db 137 · web 175 · config 11)                       |
| generados (transiciones, seed, docs)       | ✅ al día con su fuente                                                |
| DB real (`test:remote`)                    | ✅ 59/59 contra el proyecto Supabase                                   |
| build · knip · `pnpm install --frozen-lockfile` | ✅                                                                |
| e2e (Chromium, WebKit, Pixel 7, iPhone 14) | ✅ 138/138 en 3 corridas seguidas desde cero, 0 saltadas, 0 intermitentes |
| Lighthouse (9 páginas × 3)                 | ✅ 100 / 100 / 100 / 100 en las 27 corridas                            |
| Sitemap                                    | ✅ XML válido según sitemaps.org: 33 URLs canónicas, absolutas, sin duplicados, todas 200 |
| JSON-LD                                    | ✅ válido contra el vocabulario oficial de schema.org, con y sin repositorio público |

Recorrido de navegación (clic → contenido visible, con la página precargada por intención;
dos corridas aisladas, sin otras pruebas cargando el servidor):

| Recorrido                     | Chromium (mediana · máx.) | WebKit (mediana · máx.) |
| ----------------------------- | ------------------------- | ----------------------- |
| Cada ítem del sidebar (6)     | 35 · 131 ms               | 25 · 29 ms              |
| Cada etapa del pipeline (8)   | 31 · 48 ms                | 22 · 33 ms              |
| Cada tarjeta del board (8)    | 30 · 47 ms                | 28 · 32 ms              |

Lighthouse (build de producción local, Supabase real):

| Página                                        | LCP (ms, 3 corridas) | CLS | TBT (ms) |
| --------------------------------------------- | -------------------- | --- | -------- |
| `/`                                           | 905 · 904 · 904      | 0   | 0        |
| `/board`                                      | 904 · 903 · 906      | 0   | 0–2      |
| `/jobs/907-sign-in-with-github`               | 784 · 760 · 762      | 0   | 0        |
| `/replay`                                     | 757 · 779 · 757      | 0   | 6–14     |
| `/replay/903-persist-completed-pomodoros-per` | 778 · 757 · 777      | 0   | 0–7      |
| `/architecture`                               | 904 · 903 · 904      | 0   | 0        |
| `/docs/usage`                                 | 904 · 903 · 905      | 0   | 0        |
| `/docs/decisions`                             | 753 · 753 · 754      | 0   | 0        |
| `/docs/decisions/004-transactional-outbox`    | 753 · 753 · 752      | 0   | 0        |

## Decisiones tomadas

- **Prefetch + Suspense en lugar de `loading.tsx` por ruta** (decisión tuya, con la evidencia
  medida): con `loading.tsx`, la mitad de las cargas en frío pintaban el skeleton y luego el
  contenido en un segundo fragmento del stream; Lighthouse simulaba ese contenido a 3.6–4.3 s y
  Performance caía a 85–90. Ahora el board conserva su skeleton dentro de la página y cada
  enlace precarga la página completa cuando hay intención: hover, foco o toque (`IntentLink`), los
  nodos del pipeline al apuntarlos y la paleta ⌘K al abrirse. Resultado: 100 en todas las
  corridas y 404 reales.
- **Intención, no visibilidad**: primero probé precargar la navegación visible. Cada vista
  lanzaba unos 6 renders completos de páginas dinámicas con sus consultas; en e2e (una sola
  conexión a la base) eso saturó el servidor y en producción habría multiplicado por 6 las
  invocaciones y consultas de cada visita. Con intención, solo se renderiza lo que la persona va a
  abrir, y el recorrido de navegación mide igual que un visitante real: apunta, luego hace clic.
- **Precarga y tiempo real**: una página precargada puede ser anterior a un cambio recibido
  por Realtime. `LiveUpdates` recuerda el último cambio y, si ocurrió dentro de la vida de la
  precarga (5 min), refresca la página recién abierta.
- **Docs internos generados** desde `docs/GUIDE.md` y `docs/adr/` en módulos TypeScript: sin
  lectura de disco en runtime (funciona igual en Vercel); un test falla si se desactualizan.
- **Source code deshabilitado** hasta que el repo sea público, en vez de enlazar a un 404.
- **Tintes de badges al 6 %** (antes 10 %): con 10 % el rojo sobre `raised-hover` daba 4.36:1.
- **`/replay` se renderiza en sitio** (sin redirección) con `canonical` al replay destacado.
- **Filas con container queries**: la fila de un job se apila según su propio ancho, no el del
  viewport, para que el título nunca quede aplastado junto al sidebar.
- **Recorrido de navegación aislado** en proyectos Playwright seriales para que la medición de
  < 200 ms no compita con las otras pruebas en paralelo.

## Problemas encontrados y cómo se resolvieron

- Migas de pan superpuestas a 1024 px, espacio vacío en columnas del board, títulos ocultos a
  768 px, footer partido, KPIs vacíos apretados a 1024 px y código en tablas desalineado:
  corregidos en la revisión visual y fijados por las líneas base.
- **Filtros del board a 36 px en iPhone**: al correr la prueba táctil también en WebKit apareció
  que Safari ignora la altura de un `<select>` con apariencia nativa. Ahora es un `Select` dibujado
  por nosotros (`appearance-none` + chevron), con 44 px y el mismo aspecto en todos los motores.
  La prueba antes se saltaba en WebKit; ya no hay ninguna prueba saltada.
- **Sitemap incompleto e inconsistente**: no incluía las páginas de docs ni los replays, y listar
  `/replay` habría contradicho su `canonical`. Ahora lista las 33 URLs canónicas (overview, board,
  architecture, docs, 12 ADRs, 8 jobs y 8 replays). Una prueba e2e verifica que todas respondan
  200, que `/replay` no aparezca y que `robots.txt` apunte al sitemap. Todas las páginas tienen
  `<title>`, `meta description` y Open Graph propios.
- **Identidad Schema.org**: el Overview incluye JSON-LD (`WebSite` + `SoftwareApplication`, autor
  y licencia MIT), renderizado como indica la guía de JSON-LD de Next.js con `<` escapado. Al
  validarlo contra el vocabulario oficial de schema.org (cada tipo y cada propiedad, en su
  dominio) apareció que `codeRepository` no es válido en `SoftwareApplication`: el repositorio,
  cuando sea público, va en un nodo `SoftwareSourceCode` enlazado con `isBasedOn`. Ambas
  variantes (privado y público) validan sin errores. Lo cubren tests unitarios y una aserción e2e.
- **Sobrecarga del equipo y dos apagones**: macOS llevaba 118 días encendido y su carga llegó a 360
  (procesos del sistema, 8.5 GB de swap). Con esa carga, la base de pruebas tardaba más de un minuto
  en aplicar migraciones y seed. Ninguna medición se dio por buena en esas condiciones: tras el
  reinicio se verificó la integridad (`git fsck`, 139 PNG válidos, `pnpm install --frozen-lockfile`)
  y se repitió toda la batería desde cero. El arnés ahora da 180 s de arranque a la base en
  memoria (unos 20 s en un equipo libre); es un margen de arranque, no el presupuesto de una prueba.
- Contraste intermitente de badges rojos en axe: tintes al 6 % y una prueba que impide repetirlo.
- Prueba de navegación inflada por el sondeo de Playwright: ahora se mide dentro de la página.
- Lighthouse bimodal por `loading.tsx` y metadata en streaming: resuelto con la decisión de arriba.
- El apagado del equipo a mitad del trabajo: verificado `git fsck`, `pnpm install --frozen-lockfile`,
  Prettier y typecheck antes de continuar; nada quedó corrupto.

## Pasos manuales que hizo Jeremy

- Ninguno en esta subfase. Sigue pendiente la prueba de Realtime desde el SQL editor para cerrar
  la Fase 4.

## Próxima fase

Cerrar la Fase 4 con tu prueba de Realtime (sección 3 de `docs/USAGE.md`) y luego la Fase 5:
integración con GitHub (repo del playground, GitHub App, webhooks, OIDC, outbox y primer deploy
en Vercel).
