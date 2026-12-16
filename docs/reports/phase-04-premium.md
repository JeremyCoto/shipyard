# Reporte — Fase 4.7: Pulido premium

## Resumen

Pasada final de diseño antes de cerrar la Fase 4. Ningún texto se lee en vertical. Las etapas
vacías del board pasan a una línea horizontal. El hero del Overview y "At a glance" quedan sobre
el fondo, sin paneles. La barra superior es Liquid Glass casi sólida, con línea al bajar. En el
celular, el menú queda arriba a la derecha y los filtros detrás de un botón **Filters**. Una
prueba automática vigila que bordes e íconos sigan alineados en todas las páginas. Se mantienen
la paleta Graphite, la tipografía Geist, las rutas y toda la funcionalidad.

## Checklist

| # | Punto | Estado | Evidencia |
|---|---|---|---|
| 1 | Board sin texto vertical | ✅ | Solo las etapas con jobs son columnas y llenan el ancho; las vacías van en "Empty right now: Spec · Build · Gate · Approve", cada nombre con su enlace y tooltip. La misma lógica aplica con filtros. `e2e/premium.spec.ts` falla si cualquier texto de las 9 páginas usa `writing-mode` vertical o rotación |
| 2 | Menos recuadros | ✅ | Hero y "At a glance" sin paneles: un degradado radial del acento al 7 % y una línea fina. Solo quedan como tarjeta cada job, ⌘K, los avisos y el tour. Las cifras usan Geist con `tabular-nums` |
| 3 | Alineación | ✅ | Prueba en 7 páginas a 1440 y 390 px, en Chromium y WebKit: el primer elemento de la barra superior y cada franja arrancan en el mismo margen, ningún texto queda a su izquierda y cada ícono está centrado con su texto (tolerancia de 1 px). También se probó que la prueba falla cuando algo se desalinea |
| 4 | Barra superior | ✅ | Fondo `rgb(10 10 10 / 0.96)`, `blur(24px) saturate(180%)` y una línea inferior que aparece al bajar (`data-scrolled`). Prueba visual con la página desplazada a 1440 y 390 px en Chromium y WebKit; también revisa que el blur exista en el CSS compilado |
| 5 | Celular | ✅ | Menú arriba a la derecha; el panel entra desde la derecha. Foco atrapado; cierra con Escape (y devuelve el foco al botón), tocando fuera o deslizando a la derecha; respeta reduced-motion. A 375×812, el primer job termina en y=540 de 812 y solo la búsqueda queda visible; **Filters** muestra cuántos filtros hay activos. Cubierto por 4 pruebas nuevas en Pixel 7 e iPhone 14 |
| 6 | Capturas en cada cambio | ✅ | 10 páginas × 5 anchos (1440, 1024, 768, 390, 320) revisadas tras cada cambio; antes y después en `assets/phase-04-premium/` |
| 7 | Cierre | ✅ | Ver "Calidad" |

## Calidad

| Check | Resultado |
|---|---|
| Prettier · lint · typecheck · knip | ✅ 0 errores, 0 warnings |
| Código generado (docs, seed) | ✅ al día |
| Tests unitarios | ✅ 625 (core 265 · db 142 · web 207 · config 11), incluidos los de contraste y escala de diseño |
| e2e en Chromium, WebKit, Pixel 7 e iPhone 14 | ✅ **246/246 en 3 corridas seguidas**, sin intermitencias |
| Líneas base visuales | ✅ 64 actualizadas a propósito y verificadas en una segunda corrida |
| Lighthouse (build de producción) | ✅ **100/100/100/100** en 9 páginas × 2 corridas; LCP 0.78–0.91 s; CLS 0.000; TBT ≤ 26 ms |
| Desborde horizontal a 1440, 1024, 768, 390 y 320 | ✅ 0 px en las 10 páginas |

Lighthouse no audita páginas que responden 404, así que la 404 se cubre con axe y su línea base
visual en e2e.

## Capturas

- Antes: `docs/reports/assets/phase-04-premium/before/`, con 6 páginas a 1440 y 390 px y el
  Overview y el Board desplazados en Chromium y WebKit.
- Después: `docs/reports/assets/phase-04-premium/after/`, con las mismas tomas más el board a
  375×812 y el menú abierto en ambos motores.

## Decisiones tomadas

- **Etapas vacías en una línea, no en columnas.** Un nombre en vertical no se lee. La línea
  conserva la información (qué etapas existen y qué hace cada una) sin quitar ancho a las
  columnas con trabajo.
- **El blur no garantiza la legibilidad por sí solo.** La barra superior y el menú del celular
  usan un fondo al 96 %, así el texto que pasa por detrás no se lee aunque el motor no aplique el
  blur (pasa en WebKit sin GPU).
- **Filtros del celular detrás de un botón.** Así el primer job entra en la primera pantalla. El
  contador evita olvidar un filtro activo.
- **El pipeline del celular es una franja deslizable**, no una rejilla de dos columnas: ocupa un
  tercio de la altura que ocupaba la rejilla.

## Problemas encontrados y cómo se resolvieron

- **El blur de la barra superior no funcionaba en Chromium.** Al escribir la propiedad con y sin
  prefijo, el compilador de CSS dejaba solo `-webkit-backdrop-filter`, que Chromium ignora. Ahora
  se escribe una sola vez sin prefijo y el compilador agrega el prefijo; una prueba lo vigila.
- **Dos filtros seguidos se pisaban.** Elegir Risk y luego Surface muy rápido conservaba solo el
  segundo, porque cada cambio partía de las props anteriores. Ahora cada cambio parte del último
  aplicado.
- **El foco no volvía al botón del menú al cerrarlo con Escape.** Corregido.
- **Desalineaciones de 4 px:** el índice de /docs y las celdas de métricas en tablet no estaban
  en el margen de la página. Ambos corregidos.
- **"Spec writer" se truncaba a 1024 px y "#918" salía de su tarjeta.** Corregido con el ancho
  mínimo del pipeline y el salto de línea del pie de la tarjeta.

## Pasos manuales que hizo Jeremy

Ninguno en esta pasada.
