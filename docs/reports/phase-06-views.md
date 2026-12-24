# Reporte — Fase 6.E: criterio premium, interacciones y accesibilidad en todas las vistas

## Resumen
Cada vista se auditó contra un estudio de patrones de Linear y Railway hecho con REA, y se
aplicó un mismo lenguaje de interacción en todo el producto. Se agregaron atajos de teclado,
filtros como chips, pestañas en el job, una bandeja nueva **Waiting**, la paleta ⌘K con recientes
y acciones, el replay compartible por paso y la explicación por plano en Architecture. Todo
cumple WCAG 2.2 AA y tiene sus pruebas. Los colores de 3215e6e no se tocaron.

## 0. Aclaraciones pedidas

### a) Los 23 tests
| Momento | Total | web |
|---|---|---|
| Cierre de la Fase 6 (85bef21) | 815 | 283 |
| Reporte de la 6.D | 792 | 260 |
| Colores restaurados (3215e6e) e inicio de la 6.E | 834 | 302 |
| **Fin de la 6.E** | **862** | **330** |

- **Qué pasó de 815 a 792:** no se borró ningún archivo de pruebas. En `lib/__tests__/contrast.test.ts`
  hay una tabla `it.each` con un caso por par de colores. Cuando la 6.D quitó los colores de
  etapa, se fueron **46 casos** de esa tabla, uno por cada par de color sobre fondo que ya no
  existía, y se agregaron **23** nuevos: grafito, glifos de estado, la línea del Overview y la
  franja de métricas. 283 − 46 + 23 = 260.
- **Al restaurar los colores (3215e6e)** volvieron **28** casos de contraste, uno por cada color
  restaurado sobre cada fondo. Los otros **18** no volvieron porque su par ya no existe:
  - `accent` se renombró `active`, y su caso está con el nombre nuevo;
  - el relleno de acento pasó a ser el relleno `primary` grafito;
  - el tinte `bg-accent/10` ya no se usa en ningún lado.
  Ningún caso se perdió sin razón.
- **En la 6.E:** +28 pruebas (302 → 330) y **ninguna borrada**: teclado, búsqueda, recientes,
  pestañas, formatos de tiempo, encabezados de artefactos, replay y enlaces de las métricas.
  Una prueba e2e que solo corría en Chromium (copiar al portapapeles) ahora corre también en
  WebKit, así que la suite e2e queda sin ningún `skip`.

### b) Colores
- Se mantiene el sistema de 3215e6e sin cambios: azul = activo, verde = pasó, ámbar = vuelta al
  builder, violeta claro = merged/done, rojo apagado = needs human, violeta = solo Architecture y
  grafito para todo lo demás.
- **Los dos violetas se distinguen.** `--merged` `#a78bfa` es un violeta claro: tono 255°,
  luminosidad 76 %. `--flow` es un violeta más profundo: tono 258°, luminosidad 66 %. Entre ellos
  hay un contraste de 1.56:1. Además nunca aparecen juntos: el guardia de paleta falla si
  `merged` aparece en `components/architecture/` o si `flow` aparece fuera de ahí.
- **Tokens:** cada color es un token semántico documentado en `docs/design/tokens.md`, con su
  uso y su glifo. En la 6.E no se agregó ningún color.

## Checklist de la DoD
- [x] **Estudio con REA.** REA se clonó en `~/tools/rea`, fuera del repo. El resumen, con
  patrón observado, qué adoptamos y por qué, está en `docs/design/reference-study.md`. No se
  guardó nada descargado de esos sitios.
- [x] **Auditoría de cada ruta**, con 404, error, estados vacíos y `/waiting`: `docs/design/views-audit.md`.
- [x] **Interacciones de cada vista**, en la tabla de abajo.
- [x] **Lenguaje de interacción único.**
  - Hover: +3 % de blanco (`--hover-tint`). Press: +5 % (`--press-tint`), y solo los botones
    escalan a 0.98.
  - Movimiento: 150–250 ms con `--ease-out`. Nada se anima al cargar y todo respeta
    `prefers-reduced-motion`.
  - Tooltips: 12 px, a los 400 ms, con su atajo (`Hint` + `Kbd`).
- [x] **WCAG 2.2 AA.**
  - Un solo `h1` por vista y ningún nivel de encabezado saltado, medido en job y replay.
  - axe sin violaciones en todas las páginas, en Chromium y WebKit.
  - Objetivos táctiles de 44 px o más, medidos en Pixel 7 e iPhone 14.
  - Zoom al 200 % y texto al 200 % sin desborde horizontal en ninguna página.
- [x] **Un e2e de teclado por vista:** `e2e/views.spec.ts` hace la acción principal de cada vista
  sin ratón.
- [x] **Líneas base visuales** a 375, 768, 1280 y 1440 px en Chromium y WebKit: 92 en macOS y 92
  en Linux, generadas en CI.
- [x] **e2e completos tres veces seguidas:** 310/310 en cada corrida, sin fallos intermitentes y
  sin `skip`.
- [x] **Realtime en vivo** (`e2e:live`) contra el Supabase real: 2/2, y las 8 muestras
  restauradas.
- [x] **Lighthouse 100/100/100/100 y CLS 0** en todas las páginas (ver Calidad).
- [x] **Capturas de antes y después** de cada vista a 1440 y 375 px, en
  `docs/reports/assets/phase-06-views/` (`before-*.webp` y `after-*.webp`).

## Interacciones agregadas
| Vista | Interacción | Propósito |
|---|---|---|
| Overview | Cada número (In flight, Waiting, Merged) es un enlace a su lista | Un número que se puede abrir es un número que se puede comprobar |
| Overview | Clic en una parada de The line abre el Board en esa etapa | Pasar de la vista general al detalle |
| Board | `j`/`k` recorren las tarjetas, `Enter` abre, `/` busca y `Esc` limpia | Usar el board sin ratón |
| Board | Filtros como chips, cada uno con su propia ✕, y en la URL | Ver qué está activo y quitar un solo filtro; compartir la vista |
| Board | Interruptor "Show sample jobs" | Se lee como un ajuste de la vista, no como un dato |
| Pipeline | Hover o foco en una etapa atenúa las tarjetas de las demás | El diagrama y el board se leen como una sola cosa |
| Pipeline | El lazo dice "back to Builder on a fail or changes · up to 3 rounds" | El límite de rondas se entiende sin documentación |
| Waiting (nueva) | Bandeja con lista y detalle, `j`/`k`/`Enter` y la selección en la URL | Atender, uno por uno, a cada job que espera a una persona |
| Job | Pestañas Timeline/Spec/Diff/Gate/Reviews/Cost, en `?tab=` y con flechas | Leer una parte a la vez y compartirla |
| Job | Copiar id y enlace, con confirmación "Copied" | Citar el job en un issue o un chat |
| Job | Tiempo relativo, con la hora exacta en UTC al pasar el cursor o con el foco | Contexto rápido sin perder la precisión |
| Job | La pregunta para la persona va primero, con su acción principal | Lo urgente se ve en los primeros 3 segundos |
| Replay | Velocidades 1x/2x/4x, `Space`, `←`/`→` y el paso en `?step=` | Controlarlo con el teclado y compartir un momento exacto |
| Replay | Sin animación al cargar | Lo que ya pasó se muestra quieto |
| ⌘K | Recientes, grupo Actions con sus atajos y una errata permitida en palabras largas | Volver rápido a donde estabas y hacer acciones sin ratón |
| ⌘K | Botón de búsqueda en la barra superior en el celular | La paleta funciona igual en el teléfono |
| Architecture | Hover o foco en un plano: resalta sus nodos y explica su papel en una línea | Leer el sistema un plano a la vez |
| 404 y error | Título como `h1`, una frase y un camino de vuelta | Nadie queda atrapado |

## Qué se construyó
- **Componentes nuevos:** `components/ui/hint.tsx`, `ui/kbd.tsx`, `job/job-tabs.tsx`,
  `copy-button.tsx`, `relative-time.tsx`, `artifact-panel.tsx` y `waiting/inbox-keys.tsx`.
- **Página nueva:** `app/waiting/page.tsx`, la bandeja Waiting on a person.
- **Lógica:**
  - `lib/keyboard.ts`: cuándo un atajo de página puede actuar.
  - `lib/recents.ts`: recientes de ⌘K, validados al leerlos.
  - `lib/markdown-outline.ts`: niveles de encabezado y encabezado de cada artefacto.
  - `lib/job-detail.ts`: pestañas y artefactos de cada pestaña.
- **Archivos ampliados:** `lib/search.ts`, `lib/search-entries.ts`, `lib/replay.ts`,
  `lib/format.ts`, `lib/overview-line.ts` y `lib/architecture.ts`.
- **Docs:** `docs/design/reference-study.md`, `docs/design/tokens.md` y
  `docs/design/views-audit.md`. También se actualizaron `docs/GUIDE.md` y `docs/USAGE.md`.
- **Pruebas:** `e2e/views.spec.ts`, nueva, y las líneas base de todas las vistas.

## Calidad
| Check | Resultado |
|---|---|
| lint | ✅ 0 errores, 0 warnings |
| typecheck | ✅ |
| formato (Prettier) | ✅ |
| tests unitarios | ✅ 862: core 265, db 152, web 330, github 53, runner 51, config 11 (antes 834) |
| build | ✅ sin warnings |
| knip | ✅ |
| e2e (Chromium, WebKit, Pixel 7, iPhone 14 y tour) | ✅ 310/310 × 3 corridas seguidas |
| axe | ✅ 0 violaciones en todas las páginas |
| Realtime en vivo | ✅ 2/2 y muestras restauradas |
| Líneas base visuales | ✅ 92 en macOS + 92 en Linux |

Lighthouse sobre el build de producción local, 2 corridas por página:

| Página | Puntajes | LCP | CLS |
|---|---|---|---|
| `/` | 100/100/100/100 | 0.90 s | 0 |
| `/board` | 100/100/100/100 | 0.90 s | 0 |
| `/waiting` | 100/100/100/100 | 0.61 s | 0 |
| `/jobs/907-sign-in-with-github` | 100/100/100/100 | 0.76 s | 0 |
| `/jobs/907-…?tab=reviews` | 100/100/100/100 | 0.76 s | 0 |
| `/replay` | 100/100/100/100 | 0.78 s | 0 |
| `/architecture` | 100/100/100/100 | 0.90 s | 0 |
| `/docs/usage` | 100/100/100/100 | 0.90 s | 0 |
| `/docs/decisions` | 100/100/100/100 | 0.90 s | 0 |
| `/docs/decisions/004-…` | 100/100/100/100 | 0.90 s | 0 |

La 404 no tiene puntaje porque Lighthouse se niega a medir una página que responde HTTP 404
(`ERRORED_DOCUMENT_REQUEST`), y ese código es lo correcto. Esa página está cubierta por axe y por
el e2e de teclado.

## Decisiones tomadas
- **La metadata de las tarjetas se aclara en hover, no se oculta.** Ocultarla movería el layout
  (CLS) y en el celular no hay hover. Además, a Jeremy le gustan las tarjetas como están.
- **Velocidades 1x/2x/4x, con 2x por defecto.** 16x era demasiado rápido para seguirlo.
- **Las pestañas del job siguen el patrón de pestañas de WAI-ARIA.** Las seis se renderizan en
  el servidor y cambian sin hacer otra petición. La pestaña abierta se escribe en `?tab=`, así que
  un enlace abre justo esa sección, y si el enlace se abre en otra pestaña del navegador, el
  servidor la muestra directamente.
- **La bandeja Waiting renderiza de una sola vez, sin `Suspense`.** Es una consulta pequeña. Con
  streaming, Lighthouse le cobraba el segundo bloque como LCP de 4.06 s y daba 87 de
  Performance; ahora mide 0.61 s y da 100.
- **Los checkboxes de las listas de tareas en los artefactos son glifos con etiqueta**
  ("Done" / "Not done"), no `<input>`. El navegador reescribía los inputs deshabilitados entre
  el servidor y el cliente y eso causaba un aviso de hidratación.
- **Se perdona una errata solo en palabras de 5 letras o más**, para que `stats` nunca encuentre
  "Spec".
- **Los recientes de ⌘K se guardan en este dispositivo** (localStorage) y se validan al leerlos:
  solo se aceptan rutas del propio sitio.

## Problemas encontrados y cómo se resolvieron
- **Varios `h1` por página y niveles saltados** en job y replay, porque el Markdown de los agentes
  traía sus propios `h1`. Ahora sus encabezados se bajan de nivel bajo el título del artefacto.
- **Aviso de hidratación** por los checkboxes de las listas de tareas. Se reemplazaron por glifos.
- **Los enlaces de las métricas medían 20 px de alto en pantallas táctiles.** Ahora son objetivos
  completos de 44 px.
- **Tres pruebas intermitentes:**
  - Escape en el menú móvil: un tooltip abierto se cerraba primero, como pide WCAG 1.4.13, y la
    prueba no lo esperaba. Ahora lo espera y verifica ese orden.
  - La captura de ⌘K a 375 px se tomaba antes de que llegara el índice de búsqueda. Ahora espera
    a que aparezca el primer job.
  - Una diferencia de 0.01 % en una línea base. Se regeneraron las 23 líneas base que habían
    quedado bajo el umbral de diferencia.
- **El tour todavía decía "At a glance"**, el nombre del hero de antes de la 6.D. Ahora dice "The
  numbers".
- **`docs/GUIDE.md` y `docs/USAGE.md` describían velocidades 16x y el layout de antes.** Se
  actualizaron.
- **Push grande:** GitHub cortó la conexión dos veces y se reintentó por HTTP/1.1.

## Pasos manuales que hizo Jeremy
Ninguno en esta fase.

## Estado
- La fábrica sigue **pausada** y el gasto es **0 USD**.
- Sigue la **Fase 7**: el pipeline completo con el cliente simulado.
