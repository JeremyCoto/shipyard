# Reporte — Pasos 1 y 2: Board en pantallas grandes y proyecto ligero

## Resumen
En pantallas anchas, el Board reparte las tarjetas de una etapa en varias pistas en vez de estirar
una sola. Las demás vistas se revisaron con el mismo criterio. El repositorio quedó más ligero:
solo los baselines de Linux en git, capturas en WebP, dependencias revisadas y menos JS por página.
En el camino aparecieron y se corrigieron cuatro bugs reales (uno en Safari, una regresión de la
paleta, una carrera en la selección de la paleta y chips cortados antes de hidratar) y una
captura visual inestable.

## Checklist
- [x] Cada etapa del Board reparte sus tarjetas en pistas de 256–396 px, con todas las tarjetas
  del mismo tamaño y la fila inferior pegada al fondo — medido con `getBoundingClientRect`.
- [x] Una regla nueva del test de layout falla si una tarjeta mide más de 400 px desde 768 px.
  Antes del arreglo fallaba («768px: a card is 462px», «820px: a card is 511px» en la vista
  filtrada).
- [x] Capturas antes y después a 1440, 1920 y 2560 px.
- [x] Otras vistas revisadas a 2560 px y corregidas donde algo se estiraba o quedaba vacío.
- [x] Baselines de macOS fuera de git y en `.gitignore`; Playwright los genera en local si faltan,
  y en CI un baseline ausente sigue fallando.
- [x] Capturas de los reportes en WebP de 1440 px como máximo, duplicadas borradas y enlaces
  actualizados (0 enlaces rotos).
- [x] Dependencias: knip sin hallazgos, depcheck revisado, lockfile sin duplicados,
  `pnpm audit` sin vulnerabilidades altas ni críticas.
- [x] Sin archivos temporales, logs ni configuraciones sin uso en git; `.gitignore` cubre todo
  lo generado.
- [x] JS por ruta medido antes y después.
- [x] Tamaño del repo antes y después.
- [x] Historial de git sin reescribir: es una decisión pendiente para el final de la Fase 10.

## Paso 1 — Board en pantallas grandes

**Qué cambió.** El Board es una sola grilla de pistas iguales: entran tantas como caben con
tarjetas de al menos 256 px. Cada etapa recibe una pista, y las que sobran van a la etapa con más
filas, nunca más pistas que tarjetas. Las filas siguen siendo compartidas por todo el Board, así
que todas las tarjetas miden lo mismo. La lógica está en `src/lib/board-tracks.ts`: es una función
pura con 9 tests, que genera container queries.

| Ancho | Antes: ancho de tarjeta | Después: ancho de tarjeta | Tarjetas por fila en Done (5) |
|---|---|---|---|
| 1440 | 255 px | 255 px | 1 |
| 1920 | 369 px | 290 px | 2 |
| 2560 | 529 px | 292 px | 4 |

Una nota sobre lo pedido («a 1440 px caben 2 por fila en cada columna»): a 1440 px el área de
contenido mide unos 1.100 px y hay 4 etapas con trabajo. Dos tarjetas de ~280 px por columna
necesitarían unos 2.240 px, así que a ese ancho cada etapa ocupa una pista. Desde ~1.400 px de
área, la etapa con más trabajo empieza a tomar pistas extra. Ninguna tarjeta pasa de 396 px en
ningún ancho.

La vista filtrada a una sola etapa ahora usa pistas de 14 rem como mínimo: desde 768 px siempre
caben dos tarjetas lado a lado, y ninguna pasa de ~340 px.

| Ancho | Antes | Después |
|---|---|---|
| 1440 | ![](assets/phase-08-wide/before-board-1440.webp) | ![](assets/phase-08-wide/after-board-1440.webp) |
| 1920 | ![](assets/phase-08-wide/before-board-1920.webp) | ![](assets/phase-08-wide/after-board-1920.webp) |
| 2560 | ![](assets/phase-08-wide/before-board-2560.webp) | ![](assets/phase-08-wide/after-board-2560.webp) |

**Otras vistas a 2560 px:**
- **Replay:** la columna derecha (la tarjeta del paso y la línea de tiempo) medía 22 rem fijos.
  Desde 1920 px pasa a 28 rem: cada paso se lee en una línea y la tarjeta sigue por debajo de
  400 px.
- **Guía y Decision records:** el índice de ADRs dejaba ~700 px vacíos a su derecha. Ahora fluye
  en tantas columnas como caben (3 a 2560 px y 1 en pantallas normales).
- **Overview, Waiting, Job, Architecture, Try y Operator:** se revisaron sin cambios. Las filas
  de «Recent jobs» ya funcionan como tabla con columnas fijas, y no hay nada estirado.

## Paso 2 — Proyecto ligero y limpio

### a) Baselines visuales
Se sacaron de git las 160 imágenes de macOS (`git rm --cached`) y se agregó
`apps/web/e2e/**/*-darwin.png` al `.gitignore`. En `playwright.config.ts`:
`updateSnapshots: CI ? "none" : "missing"`. En una Mac, la primera corrida escribe sus baselines y
pasa; en CI, si falta un baseline, la prueba falla. En git quedan solo los 160 de Linux, que son
los que CI usa para comparar.

### b) Capturas de los reportes
| | Antes | Después |
|---|---|---|
| Archivos | 341 (251 png + 90 jpg) | 332 webp |
| Peso | 68,8 MB | 29,1 MB |

Se borraron 9 copias idénticas byte a byte (verificado con md5): las 8 de
`phase-04-layout/polish-before/`, que eran iguales a `after/`, y `after-usage-375` de la Fase 8.D,
igual a su «antes». Los reportes lo explican. Todos los enlaces de imágenes apuntan a los `.webp`
y se verificó que no queda ninguno roto.

### c) Dependencias
- **knip:** sin hallazgos (sin dependencias, exports ni archivos sin uso).
- **depcheck:** marcó 13. Todas son falsos positivos, porque se usan desde CSS, hooks de git o
  archivos de configuración: `tw-animate-css` y `shadcn` en `globals.css`; `tailwindcss` y
  `@tailwindcss/postcss` en `postcss.config.mjs`; commitlint y lint-staged en `.husky`; el plugin
  de prettier en `prettier.config.js`; el CLI de `supabase`. knip, que sí lee esos archivos, no
  reporta ninguna.
- **Duplicados:** `pnpm dedupe --check` sin cambios.
- **Nueva:** `@supabase/realtime-js@2.120.0`, la misma versión que ya usa supabase-js, así que no
  se duplica código (ver e).
- **`pnpm audit`:** 0 críticas, 0 altas, 1 moderada. Es `esbuild ≤0.24.2`, que llega a través de
  `drizzle-kit → @esbuild-kit`, y solo afecta al servidor de desarrollo de esbuild, que este
  proyecto no usa. drizzle-kit 0.31.11, la última estable, todavía la trae; la rama sin ella
  (1.0) está en beta y no se instala una beta. Queda aceptada y documentada: es una herramienta
  de desarrollo y no llega a producción.

### d) Archivos
No hay en git archivos temporales, `.tmp`, logs, `.DS_Store` ni scripts sueltos. Todo lo generado
está ignorado (`.next*`, `.turbo`, `coverage`, `test-results`, `.vercel`, `supabase/.temp`,
`node_modules` y los baselines locales). Se borró una carpeta de build local que había quedado
(`.next-dev83`, ya ignorada).

### e) JS por ruta
Se midió el JS comprimido que descarga una primera visita, con el build de producción, en
Chromium y vía CDP:

| Ruta | Antes | Después |
|---|---|---|
| `/` | 396,0 KB | 352,4 KB |
| `/board` | 399,1 KB | 355,4 KB |
| `/waiting` | 329,5 KB | 285,8 KB |
| `/jobs/907-…` | 332,3 KB | 288,7 KB |
| `/replay/903-…` | 397,8 KB | 354,2 KB |
| `/architecture` | 380,8 KB | 337,1 KB |
| `/try` | 332,5 KB | 288,8 KB |
| `/operator` | 331,1 KB | 287,7 KB |
| `/docs/usage` | 331,6 KB | 287,9 KB |
| `/docs/decisions` | 331,6 KB | 287,9 KB |

Son unos 44 KB menos por ruta (−11 a −13 %). Además, 39 KB de lo que queda (la paleta ⌘K) ahora
se descargan cuando la página está en reposo, no antes de que se pinte. Hubo dos cambios:
1. **Realtime:** el navegador solo escucha cambios de Postgres, pero descargaba supabase-js
   completo (auth, REST y storage). Ahora usa `@supabase/realtime-js`, que es el mismo cliente
   que supabase-js usa por dentro, conectado igual (llave publishable como `apikey` y como
   token). Se verificó contra el proyecto real: `pnpm e2e:live` pasó 2/2, la tarjeta se movió sin
   recargar y el indicador Live se conectó en ~25 ms en Chromium y en WebKit.
2. **Paleta ⌘K:** cmdk y el parser del índice (zod) salen del bundle inicial. Se descargan en
   reposo y el diálogo se monta cerrado, así que abre en 30–60 ms, igual que antes.

### f) Tamaño del repositorio
| | Antes (a28146d) | Ahora |
|---|---|---|
| Archivos de `main` (lo que baja un clon) | 149,0 MB | 68,6 MB |
| Imágenes en `main` | 661 · 146,0 MB | 492 · 65,5 MB |
| `.git` (`du -sh`) | 476 MB | 507 MB |
| `size-pack` | 460,3 MiB | 467,3 MiB |

`.git` no baja porque el historial conserva todas las versiones anteriores de las imágenes; solo
se reduce reescribiendo el historial. Lo que sí cambia es que ya no crece con cada cambio visual
en macOS (antes, cada actualización sumaba ~50 MB de baselines de Mac) y que el contenido de
`main` pesa la mitad.

### g) Decisión pendiente
No se reescribió el historial. Al final de la Fase 10 explico los pros y contras de limpiarlo
con `git filter-repo`, y la decisión es tuya.

## Bugs encontrados y corregidos en el camino
1. **Safari sin `requestIdleCallback`:** mi primera versión de la carga en reposo lo usaba
   directamente. En WebKit lanzaba un error y la página no terminaba de montar; los e2e lo
   detectaron. Se corrigió con `whenIdle()` (`src/lib/idle.ts`), que en Safari espera 200 ms, con
   3 tests.
2. **Regresión de la paleta:** la primera apertura tardaba ~815 ms (antes ~48 ms), porque el
   componente se cargaba recién al abrirla y React 19 agrupa las revelaciones de Suspense. Ahora
   el diálogo se monta cerrado apenas llega su código y abre en 30–60 ms, medido igual que en
   producción.
3. **Fila seleccionada en la paleta:** si los jobs llegaban después de abrirla, quedaba resaltado
   «Overview» en lugar del primer resultado. Dependía de qué llegaba antes. Ahora la primera fila
   queda resaltada hasta que la persona mueve la selección (flechas, ctrl+n/p/j/k de cmdk o el
   puntero). Hay una prueba e2e nueva que retiene el índice a propósito. Con el código anterior
   falla, comprobado: «first row selected = false | selected row: Overview».
4. **Prueba visual inestable (no era un bug del producto):** en la primera tanda de tres corridas
   falló solo la captura del job, y cada vez en más anchos (1, 4 y 6 fallos). La máscara ocultaba
   los tiempos («12m», «1h 5m»), pero no su ancho, y el resto de la línea se movía a medida que
   pasaba el tiempo desde que se cargó la base de prueba. Fijar el texto no bastó: en CI, que es
   más lento, los tiempos que avanzan cada segundo se volvían a pintar antes de la captura. La
   solución final es una hoja de estilos que solo se aplica durante la captura
   (`e2e/visual-stable.css`, opción `stylePath` de Playwright) y le da a cada elemento volátil
   una caja de ancho fijo. Con eso, 240 de 240 capturas repetidas pasaron y los baselines se
   regeneraron.
5. **Chips cortados antes de hidratar (bug real, visto en WebKit/Linux):** en CI, la prueba
   «nothing is clipped» marcaba chips de las tarjetas, y no siempre en los mismos anchos. Había
   dos causas. Una era de la prueba: contaba los chips plegados en «+2», que la tarjeta deja
   invisibles (`visibility: hidden`) para poder medirlos otra vez; WebKit incluye su texto en
   `innerText`. Ahora la prueba ignora lo invisible. La otra era real: hasta que JavaScript mide
   la fila, el HTML del servidor mostraba todos los chips y, con fuentes más anchas, el último
   quedaba cortado a la mitad en el borde de la tarjeta. Se reprodujo en local, bloqueando los
   scripts y ensanchando las letras: los mismos 8 chips que en CI. Ahora la fila salta de línea
   dentro de su altura de una línea, así que antes de JavaScript un chip que no cabe desaparece
   entero, y después se pliega en «+N» como antes. Medido de nuevo: 0 chips cortados en WebKit
   y Chromium a 768, 1024 y 1440 px.
6. **Prueba de navegación en el límite en CI:** en una corrida, dos tarjetas tardaron 448 y 462 ms
   en WebKit (el límite de CI es 400 ms; en local las mismas tarjetas tardan 34–51 ms). Para
   descartar una regresión se compilaron `main` y esta rama y se midieron igual, con la CPU
   limitada 6 veces en Chromium: mediana de 108 y 113 ms en ambas, idénticas. Era la variación
   del runner compartido. No se subió el límite: en CI, un paso que parte de una página nueva y
   se pasa del límite se mide una vez más; una regresión real falla las dos mediciones.

## Calidad
| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ |
| unit | ✅ 983 (antes 968: +9 board-tracks, +3 idle, +3 firstValue; ninguno borrado) |
| e2e | ✅ 436/436 tres corridas seguidas (antes 428: +6 de la regla de 400 px, 3 vistas × 2 navegadores; +2 de la selección de la paleta) |
| Lighthouse (build de producción, móvil) | ✅ 100/100/100/100 en las 9 páginas públicas, LCP 0,6–0,9 s, CLS 0. `/operator`: SEO 63 a propósito (`noindex`, ADR-016) |
| knip | ✅ sin hallazgos |
| audit | ✅ 0 altas, 0 críticas (1 moderada aceptada, ver c) |
| Realtime real | ✅ `pnpm e2e:live` 2/2 |
