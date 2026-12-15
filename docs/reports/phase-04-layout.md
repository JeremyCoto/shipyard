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

## Pendiente para cerrar la Fase 4

1. Que revises y apruebes el diseño en <http://localhost:3200>.
2. La prueba de Realtime desde el SQL editor (sección 3 de `docs/USAGE.md`).
3. Que escribas **"cierra la fase 4"**; entonces escribo `docs/reports/phase-04.md`.
