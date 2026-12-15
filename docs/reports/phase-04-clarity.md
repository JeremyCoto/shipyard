# Reporte — Fase 4.7: Funcionalidad y claridad

## Resumen

Esta fase hace que un reclutador entienda cada función sin que nadie se la explique. La
búsqueda ⌘K ahora encuentra jobs, decisiones y secciones de la guía, y agrupa los resultados.
Los datos de muestra son coherentes en todas las vistas y sus fechas se ven siempre recientes.
Los jobs que esperan a una persona dicen por qué, qué preguntan y qué opciones hay. Hay un tour
guiado de un minuto, el pipeline se ve compacto en el celular y la demo corre en un solo
puerto con `pnpm demo`. La paleta Graphite, el layout de la Fase 4.6 y toda la funcionalidad se
mantienen, y la batería completa queda en verde.

## Checklist (los 13 puntos)

- [x] **1. Búsqueda ⌘K.** Indexa los jobs (número, título, etapa, riesgo, superficies), los 12
      ADR y las secciones de la guía, además de las páginas y las etapas. Ranking: número exacto
      1000, título exacto 900, inicio del título 800, palabra del título 600, palabra clave 300 y
      subcadena de 3+ letras 200. Un número solo busca números de issue, así que `905` devuelve
      solo #905. Los resultados van agrupados en Jobs, Pages, Stages y Docs, y Enter abre el job.
      El índice se precarga al pasar el cursor por Search o al pulsar ⌘/Ctrl, se valida con Zod y
      mientras carga no muestra "No matches". Pruebas: 8 unitarias y 3 e2e (`905`, `stats` →
      solo #904 y #905, `outbox` → ADR-004).
- [x] **2. Coherencia del PR.** Causa real: el seed nunca guardaba `pr_number` ni `pr_url`.
      Ahora los escribe cuando hay un evento `pr_opened`, y Details muestra **#917 open**. En
      las muestras el PR no es un enlace, porque solo existe en los datos de ejemplo. Test de db
      por muestra: PR ↔ evento, ronda ↔ runs ↔ etapa y runs `running` solo en review.
- [x] **3. Números que cuadran.** "Waiting on a person 2" con el desglose "1 decision · 1
      missing info". Needs human (decisión) y Needs info (pregunta al autor) se suman, y los
      nombres son los mismos en el Overview, el filtro Outcome, la guía y la búsqueda.
- [x] **4. Fechas frescas.** Los timestamps del seed son `now() - interval`, anclados al
      momento del reseed (el último evento queda a unos 2 min). Las duraciones usan la misma
      métrica en la tarjeta, el job, el Overview y el Replay; el Replay aclara "The card at
      this step". Test: el evento más nuevo tiene entre 60 y 300 s y ninguno queda en el futuro.
- [x] **5. "Waiting on a person".** Bloque al inicio del job: cuánto lleva esperando, la
      pregunta en grande, el **Why** y, a la derecha, "What a person can do" (Approve, Ask for
      changes con `/factory feedback`, Reject con `/factory reject`). El artefacto del approver
      del seed contiene la razón y la pregunta reales. La tarjeta del board y la lista del
      Overview las resumen ("Asks:" / "Asks the author:").
- [x] **6. Revisiones realistas.** Cada revisor tiene hallazgos propios de su especialidad,
      distintos en cada job, incluido el CHANGES de UX en #904 (`weekly-chart.tsx:22`) que
      devuelve el job al builder. Test: no hay dos revisiones iguales.
- [x] **7. Tour guiado.** El botón **Take the tour · 1 min** del Overview recorre seis paradas
      (pipeline, At a glance, board, un job que espera, Replay y Architecture), cambiando de
      página cuando hace falta. Está construido sobre Radix Popover con ancla virtual. Se maneja
      con Enter, Back y Escape o ✕, y el foco vuelve al botón al terminar. Respeta el movimiento
      reducido y nunca se abre solo. En elementos altos se ancla dentro de la parte visible, así
      que nunca queda fuera de pantalla. Pruebas: 2 e2e, con axe.
- [x] **8. Pipeline en el celular.** Rejilla de 2 columnas en orden de lectura, con nodos de
      44 px. Los primeros jobs aparecen en la primera pantalla a 390 × 844 (verificado con e2e).
- [x] **9. Connecting / Reconnecting.** El indicador dice **Connecting** hasta la primera
      conexión, **Reconnecting** solo después de una caída real y **Offline** si no conecta en
      10 s. Además ignora callbacks posteriores a un desmontaje. En el build de producción, la
      consola queda vacía (sin el aviso de WebSocket).
- [x] **10. Textos.** Las columnas ya no repiten su descripción ("Waiting on a decision" + una
      pista distinta). El intake de cada muestra lleva "Out of scope: …". Las mayúsculas se
      corrigieron con `lowerFirst`, que respeta siglas como UI, y "with UI and security
      surfaces" reemplaza a "ui, security surface". Las decisiones dicen "Escalated “Título”".
- [x] **11. Columna Run.** Solo aparece si algún run tiene enlace a GitHub Actions.
- [x] **12. Enlaces.** Los enlaces de la documentación a archivos del repo (por ejemplo
      `ARCHITECTURE.md`) se resuelven como "source" y quedan deshabilitados, con el aviso
      "Available when the repo is public", hasta que el repo sea público. Hay un e2e que
      recorre todos los enlaces internos (más de 20 páginas) y exige 200 en cada uno.
- [x] **13. Puerto 3200 y `pnpm demo`.** `dev`, `start`, `pnpm demo` (build + start),
      `.env.example`, el valor por defecto de `NEXT_PUBLIC_SITE_URL` y `e2e:live` usan el 3200.
      USAGE.md y GUIDE.md lo documentan como la forma de presentar.

## Calidad

| Check | Resultado |
|---|---|
| Prettier · lint · typecheck | ✅ 0 errores, 0 warnings |
| Unit | ✅ 625 (core 265 · db 142 · web 207 · config 11) |
| Código generado (seed, docs, transiciones) | ✅ al día |
| knip | ✅ sin código ni dependencias sin usar |
| Build de producción | ✅ |
| e2e (Chromium, WebKit, Pixel 7, iPhone 14) | ✅ **176/176 en 3 corridas seguidas**, sin intermitencias |
| Líneas base visuales | ✅ 38 actualizadas a propósito y revisadas una por una |
| Supabase real: `test:remote` | ✅ 59/59 |
| Realtime en vivo (`e2e:live`, :3200) | ✅ #908 pasa a Approve sin recargar |
| Lighthouse, 9 páginas × 2 corridas | ✅ **100/100/100/100 en las 18**; LCP de 0.76 a 0.91 s; CLS 0.000 |
| Layout shift (4 cargas con CPU ×4 por página) | ✅ 0 cambios de layout en Overview, Board, Architecture, Replay y Docs |
| Desborde horizontal a 1440, 1024, 768, 390 y 320 | ✅ 0 px en las 10 páginas (50 capturas) |
| Consola en producción | ✅ sin errores ni avisos |
| Autoría | ✅ commits solo de Jeremy Coto Azofeifa, sin atribución a IA |

Las capturas finales están en `docs/reports/assets/phase-04-clarity/`: Overview, Board y los
jobs #907 y #905 a 1440 y 390, las 6 paradas del tour y la búsqueda "stats".

## Decisiones tomadas

- **La búsqueda va por una ruta del servidor** (`/api/search`, sin caché). Así los jobs nunca
  se ven desactualizados y el índice no pesa en el bundle. Las páginas y etapas se resuelven en
  el cliente, y si la ruta falla, la paleta sigue funcionando con ellas y lo avisa.
- **Los PR de las muestras no son enlaces.** #917 no existe en GitHub, y enlazarlo sería un
  enlace roto o, peor, un dato inventado.
- **El e2e compila en su propia carpeta (`.next-e2e`, con `distDir`).** Antes, correr `pnpm
  e2e` con `pnpm demo` abierto reemplazaba su build y la demo dejaba de cargar su JavaScript
  (500). Así se encontró el problema, y ya no puede pasar.
- **Las etiquetas del indicador comparten una celda de grid.** El indicador mide lo que la
  etiqueta más larga, así que no se mueve nada al conectar.
- **Las flechas del board ocupan su lugar aunque estén ocultas**, por la misma razón.

## Problemas encontrados y cómo se resolvieron

- **CLS de 0.014 en el Board y 0.002 en el Overview** (la meta es 0). Las causas eran tres: las
  flechas aparecían después de medir, el indicador cambiaba de ancho y el esqueleto de "At a
  glance" medía 10 px menos que el contenido. Se corrigieron las tres y ahora el CLS es 0.000
  en todas las corridas.
- **El tour quedaba fuera de pantalla en el Board**, porque el popover se colgaba debajo de un
  elemento más alto que la ventana. Ahora se ancla dentro de la parte visible.
- **El recorrido de enlaces superaba a veces los 30 s** porque renderizaba cada página. Ahora
  lee los enlaces del HTML servido, tarda 0.7 s y comprueba lo mismo.
- **La paleta mostraba "No matches" mientras cargaba.** Ahora tiene un estado de carga y una
  caché por sesión.
- **El test del pipeline móvil** esperaba el diseño vertical anterior. Se reescribió para la
  rejilla de 2 columnas y además verifica que ningún nodo se salga de la pantalla.

## Pasos manuales que hizo Jeremy

- La prueba de Realtime desde el SQL editor (11:40: #908 pasó solo a Approve, con Live en
  verde) y el reseed de las muestras.

## Próxima fase

Para cerrar la Fase 4, Jeremy revisa `pnpm demo` en <http://localhost:3200> y escribe
"cierra la fase 4". Después viene la Fase 5 (GitHub App, webhooks y el primer deploy en
Vercel), que necesita crear el repo playground y la GitHub App, con guía paso a paso.
