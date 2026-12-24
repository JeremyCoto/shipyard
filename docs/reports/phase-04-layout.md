# Reporte — Fase 4.6: Layout profesional sin tarjetas

## Resumen

Todas las páginas pasaron de "tarjetas grandes con mucho padding" a un layout denso de franjas a
todo el ancho separadas por líneas finas (hairlines), al nivel de Linear, Vercel o GitHub
Projects. Solo quedan como tarjeta los objetos individuales: cada job, la paleta ⌘K y los
avisos. Las vistas de diagrama (Pipeline, Architecture, Replay) llevan una textura de puntos
muy tenue, como canvas. La funcionalidad, la paleta Graphite, la tipografía y el contraste AA
se mantienen, y toda la batería queda en verde.

## Checklist

- [x] Sin tarjetas de sección: franjas con hairline de 1 px, títulos pequeños y espacio medido
      (`Section`, `PageHeader` compacto de 24 px con una línea de descripción).
- [x] Ancho completo con gutters de 16 / 24 / 32 px (utilidad `gutter-x`).
- [x] Board: pipeline a todo el ancho y sin flechas a 1440; las flechas solo aparecen si no
      cabe, junto al título y nunca encima de una etapa — probado (e2e nuevo, a 1440 y 1024).
- [x] Board: filtros en una sola barra de herramientas; las 8 columnas visibles a 1440 (las
      vacías se pliegan a 44 px con el nombre en vertical) y separadas por hairlines.
- [x] Overview: KPIs en una franja con divisores verticales y grid de 2 columnas (Recent jobs ·
      Needs a person + How it works).
- [x] Job: línea de tiempo única (eventos + artefactos por ronda) y rail fijo de 320 px con
      pares clave/valor.
- [x] Replay: barra de controles fija, pipeline sobre canvas y 2 columnas sin tarjetas anidadas.
- [x] Architecture: diagrama a todo el ancho, explicación en 2 columnas y ADRs como lista con
      divisores; los créditos a ZazenCodes y Wyder siguen aquí.
- [x] Docs: índice lateral fijo (guía + 12 ADR, sección activa marcada al hacer scroll) y
      texto a 720 px; en el celular, índice plegable **Contents**.
- [x] 0 px de desborde horizontal en 1440, 1024, 768, 390 y 320 en las 10 páginas.
- [x] Líneas base visuales actualizadas a propósito (60 capturas, Chromium + WebKit).
- [x] Capturas antes / después a 1440 y 390 en `docs/reports/assets/phase-04-layout/`.
- [x] `docs/USAGE.md` actualizado con el nuevo recorrido de cada página.

## Calidad

| Check | Resultado |
|---|---|
| lint · typecheck · Prettier · knip | ✅ 0 errores, 0 warnings, sin código muerto |
| Código generado (docs) | ✅ `check:docs` al día |
| Tests unitarios | ✅ 594 (core 265 · db 137 · web 181 · config 11) |
| Escala de diseño (grid de 4 px, tipos) y contraste AA | ✅ incluidos en los unitarios |
| Build de producción | ✅ |
| e2e (Chromium, WebKit, Pixel 7, iPhone 14, recorrido) | ✅ **140/140 en 3 corridas seguidas**, sin intermitencias |
| axe | ✅ 0 violaciones en todas las páginas (dentro de los e2e) |
| Lighthouse, 9 páginas × 2 corridas | ✅ **100/100/100/100 en las 18**, LCP 0.76–0.91 s, CLS 0 |

Lighthouse por página (Performance / Accessibility / Best Practices / SEO, LCP):

| Página | Corrida 1 | Corrida 2 |
|---|---|---|
| `/` | 100/100/100/100 · 906 ms | 100/100/100/100 · 907 ms |
| `/board` | 100/100/100/100 · 905 ms | 100/100/100/100 · 905 ms |
| `/jobs/903-…` | 100/100/100/100 · 784 ms | 100/100/100/100 · 764 ms |
| `/jobs/907-sign-in-with-github` | 100/100/100/100 · 788 ms | 100/100/100/100 · 762 ms |
| `/replay/904-…` | 100/100/100/100 · 758 ms | 100/100/100/100 · 758 ms |
| `/architecture` | 100/100/100/100 · 905 ms | 100/100/100/100 · 907 ms |
| `/docs/usage` | 100/100/100/100 · 906 ms | 100/100/100/100 · 903 ms |
| `/docs/decisions` | 100/100/100/100 · 904 ms | 100/100/100/100 · 904 ms |
| `/docs/decisions/004-…` | 100/100/100/100 · 905 ms | 100/100/100/100 · 904 ms |

## Qué se construyó

- `components/layout/section.tsx`: franja de sección con hairline, título, descripción,
  acciones y variante canvas.
- `components/layout/page-header.tsx`: header compacto (título de 24 px y una línea).
- `components/layout/synced-scroll.tsx`, `pipeline/pipeline-scroll.tsx`,
  `board/board-scroll.tsx`: las flechas de scroll viven fuera del contenido (en el encabezado
  o la barra) y solo se montan cuando algo no cabe.
- `components/board/stage-column.tsx`, `board-columns.tsx`, `board-filter-bar.tsx`: columnas
  con hairlines, columnas vacías plegadas, barra de herramientas en una fila.
- `components/overview/how-it-works.tsx`, `overview-live.tsx`, `app/page.tsx`: Overview en
  franjas y grid de 2 columnas.
- `components/job/job-story.tsx` + `lib/job-detail.ts` (`buildStory`): la línea de tiempo que
  intercala cambios de etapa y artefactos por ronda.
- `app/jobs/[slug]/page.tsx`: timeline + rail de detalles fijo.
- `components/replay/replay-player.tsx`: barra de controles fija y bandas.
- `components/architecture/system-diagram.tsx`, `app/architecture/page.tsx`: diagrama en
  canvas, explicación en 2 columnas, ADRs en lista.
- `app/docs/layout.tsx`, `components/docs/docs-nav.tsx`, `hooks/use-active-anchor.ts`: índice
  lateral fijo con la sección activa.
- `content/docs-source.ts`: el índice de la guía se extrae del Markdown (con pruebas) en vez
  de repetirse dentro del texto.
- `app/globals.css`: token `--text-heading`, utilidades `gutter-x` y `canvas-dots`.
- Eliminado: `components/layout/panel.tsx` y `groupByRound` (sin uso).

## Decisiones tomadas

- **Columnas vacías plegadas a 44 px.** Es la única forma de mostrar las 8 columnas a 1440
  sin encoger las tarjetas por debajo de lo legible. Siguen siendo una región con nombre y
  explican la etapa al lector de pantalla y en el tooltip.
- **Descripción de cada columna** en una línea gris (y el detalle en el tooltip), como pedía la
  especificación.
- **Rail del Job a 320 px** fijo desde 1280 px; en pantallas más chicas los detalles aparecen
  arriba, antes de la línea de tiempo, porque son lo primero que se consulta.
- **Tags de la tarjeta un paso más chicos** que en una página, para que quepan en una columna
  angosta sin saltar de línea.
- **Controles de la barra con anillo interior en vez de borde**: el borde le restaba 2 px al
  control y en táctil quedaba en 42 px; con el anillo mide los 44 px exigidos.
- **La textura de puntos solo en vistas de diagrama** (pipeline, sistema, secuencia y replay),
  nunca detrás de texto denso.

## Problemas encontrados y cómo se resolvieron

- **Desborde en el board a 1024 px o menos (261–761 px).** Los textos `sr-only` de las
  columnas plegadas tienen posición absoluta y escapaban del contenedor con scroll. Se hizo
  posicionado el contenedor y cada columna; el desborde quedó en 0 px en todas las anchuras.
- **Espaciados fuera del grid de 4 px** (32 casos de medios pasos como `py-2.5`) detectados
  por la prueba de escala de diseño. Se pasaron todos al grid.
- **Contraste**: el contador rojo de "Needs human" sobre `bg-danger/10` bajaba de 4.5:1 sobre
  la superficie en hover; se usó `bg-danger/6`, que lo cumple.
- **Hora mal alineada** en filas angostas (columna derecha del Overview): quedaba con ancho
  fijo y alineada a la derecha al apilarse; ahora solo se fija en filas anchas.

## Pasos manuales que hizo Jeremy

Ninguno en esta fase.

## Pulido final (después de tu revisión)

Cuatro detalles que pediste, más la confirmación de Realtime.

### Qué cambió

| Página | Antes | Ahora |
|---|---|---|
| Architecture | Cada plano era una caja con cajas dentro; GitHub dejaba medio ancho vacío y las conexiones eran solo texto. | Tres bandas con su nombre a la izquierda y los nodos en un grid de 6 columnas que llena el canvas de puntos. 8 conectores SVG con su etiqueta encima (signed webhooks, OIDC runner calls, workflow_dispatch, allowed transitions, effects same tx, pending effects, pg_cron sweep, Realtime changes). Hover, focus o tap en un nodo enciende sus conexiones en azul con un flujo animado (apagado con movimiento reducido) y actualiza **What it does**. Si no cabe (1024 px con sidebar) se desplaza de lado con flechas en el encabezado; bajo 672 px de contenedor los planos se apilan y las conexiones pasan a la lista **How they talk**. |
| Overview | El título dejaba un hueco a la derecha con los botones lejos. | Botones justo debajo del texto y, a la derecha, **At a glance**: en curso, esperando a una persona (rojo si hay alguno), mergeados y el último movimiento con enlace al job. Se actualiza con Realtime. |
| Job | "JeremyCoto/shipyard-playground" se partía en dos líneas. | Una línea, truncada con "…", nombre completo en tooltip y enlace a GitHub (nueva pestaña, anunciado a lectores de pantalla). Además se corrigió un desborde de 37 px a 320 px en esta página. |
| Replay | Antes de Play la mitad de abajo quedaba vacía. | La línea de tiempo completa y la lista de artefactos aparecen desde el inicio en gris ("Still to come" para lectores de pantalla); cada paso se ilumina y cada artefacto se abre cuando el agente lo escribió. |

Capturas antes y después (1440 y 390 px; Architecture también a 1024): el antes del pulido es
`docs/reports/assets/phase-04-layout/after/` (las mismas imágenes, guardadas una sola vez) y el
después, `polish-after/`.

### Checks

| Check | Resultado |
|---|---|
| lint · typecheck · Prettier · knip · docs | ✅ 0 errores, 0 warnings |
| Tests unitarios | ✅ 602 (core 265 · db 137 · web 189 · config 11); nuevos: geometría de conectores, bandas que llenan las 6 columnas, resumen de la línea |
| e2e (Chromium, WebKit, Pixel 7, iPhone 14 y recorrido medido) | ✅ **150/150 en 3 corridas seguidas**, sin intermitencias |
| e2e nuevos | ✅ 8 conectores y 2 encendidos al pasar sobre Outbox; sin flechas a 1440; lista de conexiones en móvil; At a glance con enlace; repositorio en una línea con tooltip; replay con 13 pasos y 12 "por venir" que bajan a 6 en el paso 7 |
| Realtime en tu Supabase real (`e2e:live`) | ✅ #908 pasa de Review a Approve sin recargar (2.1 s); muestras restauradas antes y después |
| Lighthouse, 9 páginas × 2 corridas | ✅ 100/100/100/100 en las 18; LCP 0.76–0.91 s; CLS 0 |
| Desborde horizontal | ✅ 0 px en las 10 páginas a 1440, 1024, 768, 390 y 320 |
| Líneas base visuales | ✅ 18 actualizadas a propósito (Overview, Architecture y Replay × 3 anchos × 2 motores) |

### Decisiones

- **Conectores medidos, no dibujados a mano.** Las líneas se calculan con la posición real de cada nodo (ResizeObserver + carga de fuentes), así siguen alineadas a cualquier ancho; con solapamiento suficiente la línea es recta y nítida, si no, una curva en S.
- **Prueba de Realtime automática y opcional.** `pnpm --filter @shipyard/web e2e:live` ejecuta el mismo `realtime-demo.sql` contra tu proyecto. No corre en `pnpm e2e` ni en CI porque necesita la base real.
- **"At a glance"** en lugar de "The line now", para no repetir el título "The line right now" del pipeline.

### Problemas encontrados y resueltos

- Desborde de 37 px en `/jobs/...` a 320 px: el grid no tenía pista explícita bajo `xl`; ahora es `grid-cols-1`.
- "@shipyard/core" se salía de su nodo a 1024 px: lienzo mínimo de 64 rem y corte de palabra dentro del nodo.
- El enlace del último movimiento medía 20 px de alto en táctil; ahora cumple los 44 px.

## Pendiente para cerrar la Fase 4

1. Que revises y apruebes el diseño en <http://localhost:3200>.
2. ~~La prueba de Realtime desde el SQL editor~~: hecha por ti (#908 pasó a Approve sin recargar)
   y confirmada de nuevo con `e2e:live` después del pulido.
3. Que escribas **"cierra la fase 4"**; entonces escribo `docs/reports/phase-04.md`.
