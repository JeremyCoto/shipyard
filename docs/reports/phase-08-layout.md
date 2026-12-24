# Reporte — Fase 8.D: layout fluido y sin huecos en todas las vistas

## Resumen
Todas las vistas ocupan ahora el ancho completo entre el sidebar y el borde derecho, sobre un
solo fondo de página, sin cajas que encierren secciones ni franjas vacías a los lados, de 320 a
2560 px. Las columnas hermanas terminan a la misma altura, y las tarjetas del board miden
exactamente lo mismo a cualquier ancho. Una prueba nueva mide todo esto en 18 anchos y falla
si vuelve a aparecer un hueco. Los colores de 3215e6e no se tocaron. La fábrica sigue pausada
y el gasto es 0 USD.

## Checklist de la DoD
- [x] **Sin scroll horizontal en ninguna vista y en ningún ancho**: `e2e/layout.spec.ts` recorre
  12 vistas × 18 anchos (320, 360, 375, 390, 414, 430, 768, 820, 834, 1024, 1180, 1280, 1366,
  1440, 1536, 1728, 1920 y 2560) y exige `scrollWidth === clientWidth`. 0 px en todos.
- [x] **El contenido ocupa todo el ancho disponible**: la misma prueba mide que los márgenes
  laterales sean iguales al gutter `clamp(16px, 3vw, 56px)` (±2 px). Ya no hay `max-width` que
  deje franjas: a 1920 el contenido va de 260 a 1920 px y su texto empieza en 316 px.
- [x] **Ninguna sección con fondo distinto al de la página**: la prueba revisa el fondo de cada
  elemento visible. Solo se permiten, documentados, topbar, sidebar, ⌘K, toasts y tarjetas.
- [x] **Columnas hermanas sin diferencias de altura de más de 48 px**: medido en Overview,
  Waiting, Job, Try, Operator y Architecture. En el hero del Overview la diferencia es 0 px
  (prueba "the line … ends level with the statement").
- [x] **Tarjetas del board del mismo tamaño**: 202 px de alto en todos los anchos y un solo
  ancho por pantalla (prueba "board cards share one size").
- [x] **Zoom al 200 %** (720×450 a DPR 2): 0 px de desborde en las 10 vistas.
- [x] **Texto al 200 %** (tamaño de letra del navegador en 32 px, con CDP
  `Page.setFontSizes`): 0 px de desborde en las 11 vistas, a 1440 y a 1920.
- [x] **Ventana baja (1366×768)**: el primer job del board se ve sin bajar (prueba nueva).
- [x] **axe sin violaciones** en todas las vistas, Chromium y WebKit.
- [x] **Lighthouse 100/100/100/100 y CLS 0** en el build de producción local (2 corridas por
  página). LCP de 0.6 a 0.9 s.
- [x] **e2e completos tres veces seguidas**: 428/428 en cada corrida, sin fallos intermitentes, y en
  verde también en CI (Linux).
- [x] **Baselines visuales nuevos** a 6 anchos representativos en Chromium y WebKit, en macOS
  y Linux (ver Decisiones).
- [x] **Capturas antes y después** de 9 vistas a 375, 834, 1440, 1920 y 2560 px, en
  `docs/reports/assets/phase-08-layout/`.
- [x] lint, typecheck, unit, build y knip en verde.
- [x] Commits solo a nombre de Jeremy, sin atribución.

## Cambios por vista

### Todas
- Un solo gutter, `--gutter: clamp(16px, 3vw, 56px)`, del sidebar al borde de la ventana. Se
  quitó el `max-width` fijo del contenido; solo los textos largos conservan un ancho de lectura
  (unos 60ch) dentro de su columna.
- Las secciones se separan con hairlines de borde a borde, no con cajas. Se eliminó el panel del
  hero (fondo distinto, bordes y brillo radial `.hero-glow`).
- La utilidad `hairline-grid` dibuja los divisores entre celdas, y la línea de arriba y la de
  abajo cruzan todo el ancho, igual que las de las demás secciones.

### Overview
- **Hero**: el titular y los botones a la izquierda, **The line** a la derecha, y las dos
  columnas terminan a la misma altura (0 px de diferencia, medido).
- **The line** ya no deja espacio muerto. Debajo de los nodos va la leyenda de las marcas
  (Working, Queued, Done, Failed or closed), luego los jobs en curso por nombre y, en el espacio
  que queda, los últimos resultados. Solo se muestran filas completas (de 1 a 5, según la altura
  libre), así que ninguna queda cortada. Al final, **Last move**.
- **Un dato, una vez**: el job de Last move no se repite en la lista de en curso.
- **En cola y trabajando por separado**: The line cuenta los dos estados igual que la métrica
  **In flight** ("0 in flight · 1 queued"), y una prueba comprueba que coinciden.
- Estado vacío en una sola línea: "No jobs in flight · Label an issue with factory to start".
- Métricas y **Results from real jobs** a todo el ancho, en columnas iguales con divisores.
- **Recent jobs** como tabla: el título a la izquierda y el riesgo, la etapa, el costo y el
  tiempo en columnas fijas a la derecha. Muestra 5 filas y **See every job on the board**.
- **Waiting on a person** al lado de Recent jobs desde unos 1540 px, con las filas a la misma
  altura. Si esperan menos de 5 jobs, las filas libres explican cómo responde una persona.
  Debajo de ese ancho, las dos listas se apilan a todo el ancho.
- **How it works**: 4 pasos en una fila en escritorio, 2×2 en tablet y apilados en el celular.

### Board
- Las columnas se reparten todo el ancho y van separadas por hairlines.
- **Tarjetas idénticas**: cada fila de tarjetas es una fracción igual de una grilla sin altura
  fija, así que todas toman la altura de la más alta (202 px). El título ocupa siempre 2 líneas,
  "Asks:" otras 2, los chips de checks una sola línea (con "+N" y tooltip si no caben), y la
  fila de abajo (autor, costo, tiempo, PR) queda pegada al fondo.
- **Needs human** no tiene fondo rojizo de sección: el rojo va solo en el borde y en la marca
  de cada tarjeta.
- **Pipeline**: el espacio entre etapas bajó de 16 a 12 px. Así, desde 1024 px, "Spec writer" y
  "Needs human" se leen completos y no hacen falta flechas de scroll.

### Job
- La línea de tiempo va a la izquierda y el artefacto elegido se abre completo a su lado. Ya no
  queda un área vacía a la derecha. En pantallas angostas, el resumen se lee debajo del evento.
- El bloque **Waiting on a person** reparte la pregunta y **What a person can do** en columnas
  iguales.
- **Details** sigue fijo a la derecha mientras se baja.

### Waiting
- La lista a la izquierda y el detalle a la derecha ocupan toda la altura de la ventana. La lista
  hace scroll por su cuenta y el detalle se queda fijo.
- Una tercera columna, **How a person answers**, explica las cuatro formas de responder
  (contestar en el issue, `/factory feedback`, mergear el PR, `/factory retry` o
  `/factory reject`). Sin nada elegido, esa guía ocupa el detalle, en vez de un panel vacío.
- El texto que precede a la pregunta ("Asks the author", "Asks", "Needs a retry") se comparte
  con el Overview, así que las dos vistas dicen lo mismo.

### Try it
- Las 6 opciones van en 1 columna en tablet y celular, 2 en escritorio y 3 desde 1920 px. Cada
  opción mide al menos 44 px de alto.
- **Nada preseleccionado**: **Open the issue** se activa solo cuando el visitante elige una
  opción.
- **Your next request** y el mensaje de bloqueo muestran la hora en la zona del visitante y en
  relativo ("in 23 h"), con la hora exacta en UTC en un tooltip.
- **What happens next** a todo el ancho, en 4 pasos.

### Operator
- **Now** y **Controls** en columnas iguales a todo el ancho. **Recent deliveries**, tabla a
  ancho completo con las columnas alineadas.

### Replay, Architecture y Docs
- **Replay**: el reproductor y la línea de tiempo a todo el ancho, con las columnas
  equilibradas.
- **Architecture**: **What it does** va en dos columnas en pantalla ancha, y los créditos se
  dividen en **Inspired by** y **Built as**.
- **Docs**: desde 1280 px, la guía va a la izquierda y los ADR en una columna propia a la
  derecha, para que no sobre espacio a los lados del texto.
- Los bloques de código que no caben se desplazan de lado y reciben el foco con `Tab` (WCAG
  2.1.1). Lo detectó axe en el tour.

## Calidad

| Check | Antes de la 8.D | Después |
|---|---|---|
| lint | ✅ | ✅ 0 errores, 0 warnings |
| typecheck | ✅ | ✅ |
| unit | 960 | ✅ **968** (core 274, db 156, runner 69, github 60, config 11, web 398) |
| e2e | 342 | ✅ **428** × 3 corridas seguidas, sin fallos, y CI en verde |
| baselines visuales | 216 archivos, 51 MB (4 anchos) | ✅ 320 archivos, 79 MB (6 anchos × 2 navegadores × 2 sistemas) |
| build | ✅ | ✅ |
| knip | ✅ | ✅ sin código muerto |
| Lighthouse | 100 | ✅ 100/100/100/100, CLS 0, LCP 0.6–0.9 s |
| axe | ✅ | ✅ sin violaciones |

**Lighthouse por página**: `/`, `/board`, `/waiting`, `/replay`, `/replay/903-…`,
`/architecture`, `/try`, `/docs/usage`, `/docs/decisions`, `/docs/decisions/004-…` y el job real
`/jobs/033-clear-completed-tasks`, todas en 100 en las 4 categorías. Hay dos límites conocidos,
ya documentados en `phase-08.md`:
- `/operator` tiene SEO 63 a propósito, porque es `noindex`. Las otras 3 categorías dan 100.
- La página 404 no se puede medir con Lighthouse: responde 404 a propósito. Su accesibilidad la
  cubre el e2e con axe.

**Ningún test se borró.** Estos cambiaron, cada uno por una razón:

| Test | Cambio | Por qué |
|---|---|---|
| Recent jobs (`pages.spec.ts`) | espera 5 filas en lugar de 6 | las dos listas del Overview muestran 5 filas para terminar a la misma altura |
| Estado de The line (`pages.spec.ts`) | regex de "in flight · queued" | ahora cuenta en cola y trabajando por separado, como la métrica |
| Ancho del board (`premium.spec.ts`) | mide los bordes reales de las columnas | las columnas ya no tienen caja propia; el borde es el hairline |
| Alineación (`premium.spec.ts`) | ignora el contenido solo para lectores de pantalla | `sr-only` mide 1 px por diseño y no forma parte del layout visible |
| Try it (`access.spec.ts`) | las opciones salen deshabilitadas sin sesión | sin login no se puede abrir un pedido, y ahora la interfaz lo dice |

**Tests nuevos**: `e2e/layout.spec.ts` (18 anchos × 12 vistas), la línea sin repetidos y a la
misma altura, las listas lado a lado con las filas alineadas, la ventana baja, `earlierResults`
(unit), `code-block` (unit) y Try sin preselección ni horas en UTC (unit). Después de la
primera corrida de CI se agregaron 6 más: los chips que crecen después del primer render (2
navegadores) y la altura de las filas de Recent jobs cuando cambia el reloj (390 y 320 px, 2
navegadores).

## Capturas antes y después
Las 89 capturas (9 vistas × 5 anchos × antes/después, menos una repetida) están en
`docs/reports/assets/phase-08-layout/`, nombradas `before-<vista>-<ancho>.webp` y
`after-<vista>-<ancho>.webp`. Las vistas son overview, board, job, waiting, replay,
architecture, try, operator y usage. La guía a 375 px no cambió: su antes y su después eran la
misma imagen, guardada una sola vez como `before-usage-375`.

| Vista | 1920 antes | 1920 después |
|---|---|---|
| Overview | ![](assets/phase-08-layout/before-overview-1920.webp) | ![](assets/phase-08-layout/after-overview-1920.webp) |
| Board | ![](assets/phase-08-layout/before-board-1920.webp) | ![](assets/phase-08-layout/after-board-1920.webp) |
| Job | ![](assets/phase-08-layout/before-job-1920.webp) | ![](assets/phase-08-layout/after-job-1920.webp) |
| Waiting | ![](assets/phase-08-layout/before-waiting-1920.webp) | ![](assets/phase-08-layout/after-waiting-1920.webp) |
| Try it | ![](assets/phase-08-layout/before-try-1920.webp) | ![](assets/phase-08-layout/after-try-1920.webp) |

## Decisiones tomadas
- **Baselines visuales en 6 anchos, no en 18** (tu elección): 320, 390, 834, 1440, 1920 y 2560.
  Los 18 anchos habrían sumado unos 300 MB al repo con cada cambio visual. La geometría de los 18
  la sigue midiendo `layout.spec.ts`, sin guardar imágenes.
- **Las listas del Overview van lado a lado solo desde unos 1540 px** (contenedor ≥ 80rem). A
  1440, con 2/3 del ancho, al título de Recent jobs le quedaban unos 130 px ("#908 Add keybo…").
  Quitarle columnas (costo, riesgo o el badge Sample, que es obligatorio) habría sido peor. Por
  debajo de ese ancho se apilan a todo el ancho, sin huecos.
- **Capturas del reporte en JPEG**: las de 1920 y 2560 se reducen a 1280 px de ancho y todas se
  cortan a 2400 px de alto. Pasan de 31 MB a 13 MB, como en las fases anteriores, y siguen
  dejando ver el layout. Las capturas a tamaño real son los baselines PNG.
- **Autoría en el playground** (tu elección): los commits del bot de la fábrica se quedan como
  están, porque son la evidencia del producto. El repo `shipyard` es 100 % tuyo.
- **Prueba de texto al 200 %**: se hace con el tamaño de letra del navegador (CDP), no con
  `html { font-size: 200% }`, porque así es como lo cambia una persona y las media queries lo
  respetan. El otro método daba falsos positivos.

## Problemas encontrados y cómo se resolvieron
- **Espacio vacío en The line**: se llenó con los últimos resultados, solo con las filas que
  caben completas (consultas de altura del contenedor).
- **El mismo job dos veces** (en curso y en Last move): ahora se excluye de la lista.
- **Etiquetas del pipeline cortadas a 1024 px**: se redujo el espacio entre etapas.
- **axe en el tour**: un bloque de código con scroll no recibía el foco. Se creó `CodeBlock`
  con `tabIndex={0}` y anillo de foco.
- **Filas de Waiting desalineadas 1 px** respecto de Recent jobs: se igualaron las alturas, y
  ahora todas las filas empiezan en la misma y (1066/1130/1194/1258/1322).
- **Las líneas de Try it no cruzaban todo el ancho** (300–1880 en lugar de 260–1920 a 1920 px):
  la línea de arriba y la de abajo pasaron a un contenedor de borde a borde.

### Lo que encontró CI en Linux (y no aparecía en macOS)
La primera corrida de CI de este PR falló en WebKit sobre Linux. Antes de corregir nada se
buscó la causa de cada falla, y resultaron ser tres problemas reales:

1. **Chips de las tarjetas cortados** (falla real, se repetía siempre). `ChipRow` medía el ancho
   de los chips una sola vez, en el primer render, cuando la fuente de respaldo todavía estaba
   en pantalla. Al llegar Geist, los chips crecían, pero la fila seguía usando los anchos
   viejos, y la píldora "+1" quedaba 28 px fuera de su fila, donde `overflow: hidden` la cortaba.
   Un visitante con conexión lenta lo habría visto igual. En macOS no aparecía porque allí la
   fuente de respaldo mide casi lo mismo que Geist.
   - **Corrección:** los chips que no caben siguen en el layout, invisibles y fuera del flujo,
     así que se pueden medir de nuevo, y un `ResizeObserver` sobre cada chip vuelve a
     acomodar la fila.
   - **Prueba nueva** que ensancha los chips después de cargar la página. Se comprobó que
     **falla con el código anterior** ("+1 by 28px") y pasa con el nuevo.
2. **Pruebas que medían antes de tiempo** (alignment y j/k, intermitentes). React muestra el
   contenido del stream un momento después de que termina, así que "red en silencio" no
   garantizaba que el contenido ya estuviera. Ahora el `goto` de las pruebas espera a que no
   quede ningún esqueleto ("Loading…", que ya era un `role="status"` accesible) y a que las
   fuentes estén cargadas. Los esqueletos del catálogo `/design` se marcan como muestras
   (`data-specimen`), y la primera `j` se reenvía hasta que el board escucha teclas.
3. **Filas de Recent jobs que crecían con el reloj** (lo encontró la nueva espera). En el
   celular, si el tiempo cabía o no junto a los badges dependía de su largo: al pasar de "59m" a
   "1h 00m", la fila crecía 24 px mientras se leía. Ahora el costo y el tiempo van juntos a la
   derecha, y el tiempo reserva el ancho de su valor más largo ("12d 23h"). Una prueba cambia el
   tiempo entre "1m" y "12d 23h" y exige la misma altura.

Además, las horas de la línea de tiempo del Replay ("11:02 UTC") cambiaban con cada recarga de
las muestras y no estaban enmascaradas en las pruebas visuales: pasaban solo porque la
diferencia quedaba dentro del umbral. `LocalMoment` ahora lleva `data-volatile`, como el resto
de los tiempos.

Cada baseline que cambió se revisó antes de aceptarlo. Solo cambiaron el Overview a 320, 390 y
834 px, por las filas nuevas, y Replay, por las horas enmascaradas. Tres imágenes de Linux que
GitHub reescribió sin ninguna diferencia visible (0 píxeles) se dejaron como estaban.

## Pasos manuales que hizo Jeremy
- La prueba en vivo de la Fase 8: Resume, el pedido #33 desde Try it, el bloqueo del segundo
  pedido y la pausa (ver `phase-08.md`).
- Las dos elecciones de esta fase: 6 anchos de baseline y conservar al bot como autor en el
  playground.

## Próxima fase
**Fase 9 — Hardening y producción**:
- headers y CSP, rate limits y la checklist de seguridad con evidencia;
- error boundaries, logs con correlación, runbooks y Dependabot;
- `pnpm export:replay` y datos reales por defecto.

No necesita nada de tu parte, salvo revisar al final.
