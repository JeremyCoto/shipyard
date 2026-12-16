# Guía de uso de Shipyard (en español)

Esta guía es para Jeremy: cómo arrancar el proyecto, qué hace cada página, cómo probar el
tiempo real y cómo presentarlo en una entrevista. La versión en inglés para el público está en
[`GUIDE.md`](GUIDE.md) y se ve dentro de la app en `/docs/usage`.

---

## 1. Arrancar el proyecto en local

### Lo que necesitas

| Herramienta | Versión             | Cómo comprobarla |
| ----------- | ------------------- | ---------------- |
| Node.js     | 24 (ver `.nvmrc`)   | `node -v`        |
| pnpm        | 10                  | `pnpm -v`        |
| Git         | cualquiera reciente | `git --version`  |

El CLI de Supabase viene con el proyecto y no hace falta Docker.

### Paso a paso

1. Abre la terminal en la carpeta del proyecto:

   ```bash
   cd ~/shipyard
   ```

2. Instala las dependencias de todo el monorepo:

   ```bash
   pnpm install
   ```

3. Verifica que `apps/web/.env.local` existe y tiene valor en las cuatro variables de
   Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` y `DATABASE_URL`. Ya están puestas desde la Fase 4. Si algún día
   empiezas de cero, copia la plantilla y llénala:

   ```bash
   cp .env.example apps/web/.env.local
   ```

   Nunca subas ese archivo a git (ya está ignorado) ni pegues sus valores en un chat.

4. Compila y levanta la versión de producción en <http://localhost:3200> con un solo comando:

   ```bash
   pnpm preview:prod
   ```

   **Usa `pnpm preview:prod` para presentar el proyecto.** En producción cada página abre al instante;
   el servidor de desarrollo compila cada página la primera vez que la abres (unos 3 s).

5. Para desarrollar (recarga al guardar), usa el servidor de desarrollo, en el mismo puerto:

   ```bash
   pnpm --filter @shipyard/web dev
   ```

   Todo usa el puerto **3200**: `pnpm preview:prod`, el servidor de desarrollo y la prueba en vivo de
   Realtime. Las pruebas e2e usan su propio servidor en el 3100 para no chocar con el tuyo.

### Comprobar que todo está bien

| Comando                                  | Qué comprueba                                                         |
| ---------------------------------------- | --------------------------------------------------------------------- |
| `pnpm lint`                              | Reglas de código y de fronteras entre paquetes                        |
| `pnpm typecheck`                         | Tipos de TypeScript en modo estricto                                  |
| `pnpm test`                              | Tests unitarios y de base de datos (en un Postgres en memoria)        |
| `pnpm e2e`                               | Pruebas en navegador (Chromium y WebKit), accesibilidad y capturas    |
| `pnpm knip`                              | Código y dependencias sin usar                                        |
| `pnpm --filter @shipyard/db test:remote` | Tu proyecto real de Supabase: extensiones, cron, Realtime, RLS y seed |
| `pnpm --filter @shipyard/web e2e:live`   | Realtime de punta a punta contra tu Supabase (ver sección 3)          |

---

## 2. Recorrido por cada página

Todas las páginas comparten el mismo marco:

- **Sidebar (izquierda):** las páginas; debajo, **Pipeline** con cada etapa y cuántos jobs hay
  en ella; al final, **Resources** con la guía y las decisiones de arquitectura. **Source code**
  aparece en gris con el aviso "Available when the repo is public" hasta que el repositorio sea
  público. Se oculta con el botón de arriba a la izquierda o con `⌘B`.
- **Barra superior:** dónde estás (migas de pan), el indicador de conexión y la búsqueda que
  abre la paleta de comandos. El indicador dice **Connecting** mientras se conecta por primera
  vez, **Live** cuando ya recibe cambios y **Reconnecting** solo si la conexión se cae después.
- **En el celular:** el sidebar se vuelve un menú (ícono de tres líneas arriba a la derecha).
  El panel entra desde la derecha y se cierra con Escape, tocando fuera o deslizando a la
  derecha.
- **Al bajar por la página** la barra superior se queda fija, casi sólida, y aparece una línea
  fina debajo: nada del contenido se lee a través de ella.

### Overview — `/`

- **Qué haces:** lee el título, haz clic en una etapa del diagrama (por ejemplo **Needs
  human**), prueba **Watch a replay** y pulsa **Take the tour · 1 min** para el recorrido
  guiado.
- **Qué debes ver:** la página está hecha de franjas a todo el ancho separadas por líneas finas,
  sin tarjetas grandes:
  - arriba, el título con los botones **Watch a replay** y **Open the live board** justo debajo
    del texto, junto a **Take the tour**; a la derecha, **At a glance**: **In flight** (jobs en
    curso), **Waiting on a person** con su desglose (por ejemplo "1 decision · 1 missing info",
    en rojo si hay alguno), **Merged** y el último movimiento, con un enlace al job. Se
    actualiza solo;
  - **The line right now**: el diagrama del pipeline sobre un fondo de puntos, con un número en
    cada etapa;
  - **Results from real jobs**: el estado vacío "No real jobs yet" y, en una sola fila, lo que
    medirá cada métrica;
  - abajo, dos columnas: a la izquierda **Recent jobs** como lista de filas (todos con el badge
    **Sample**); a la derecha **Waiting on a person**: cada job que espera, con lo que pregunta
    ("Asks:" o "Asks the author:"), y **How it works** en cuatro pasos.
- **Nombres:** **Needs human** es la etapa donde el approver pide una decisión; **Needs info**
  es cuando intake le pregunta algo al autor del issue. **Waiting on a person** es la suma de
  las dos, y por eso su número es el de ambas etapas juntas.
- **Qué significa:** las métricas solo cuentan jobs reales, nunca las muestras. Por eso, hasta
  que la fábrica procese su primer issue real (Fase 6), no hay números que mostrar. Mostrarlos
  con datos de ejemplo sería engañar.

### Board — `/board`

- **Qué haces:** haz clic en una etapa del pipeline para filtrar y otra vez para quitar el
  filtro. Prueba los filtros **Risk**, **Surface** y **Outcome** de la barra de herramientas,
  busca `#905` y pasa el cursor por el nombre de una columna para leer qué hace esa etapa.
- **Qué debes ver:**
  - el pipeline como una franja a todo el ancho; en pantallas de 1440 px cabe entero y no hay
    flechas. Si la ventana es más angosta, aparecen las flechas ‹ › junto al título
    **Pipeline**, nunca encima de una etapa;
  - debajo, una sola fila con la búsqueda, los filtros y **Show sample jobs**; luego una línea
    "Empty right now: Spec · Build · Gate · Approve" con las etapas sin jobs (cada nombre se
    puede pulsar y tiene su explicación al pasar el cursor) y el texto "Showing 8 of 8 jobs";
  - solo las etapas con jobs como columnas, repartidas en todo el ancho y separadas por líneas
    finas. Si eliges una etapa vacía, el board lo dice ("Nothing in Spec right now") y ofrece
    **Show every stage**;
  - **#905** en **Intake** con el badge **Needs info** y la línea "Asks the author: …" con la
    pregunta. **Needs human** se resalta en rojo y su tarjeta (**#907**) dice "Asks: …" con la
    pregunta para la persona. La URL cambia con cada filtro;
  - en el celular, el pipeline es una franja que se desliza de lado, solo queda visible la
    búsqueda y los filtros Risk, Surface, Outcome y Show sample jobs se abren con el botón
    **Filters**, que muestra cuántos hay activos. El primer job se ve sin bajar.
- **Qué significa:** el board es el estado real de la base de datos. Como los filtros viven en
  la URL, puedes compartir una vista filtrada. Si las columnas no caben, se desplazan de lado
  dentro de su propia zona (con las flechas de la barra) y la página nunca se corta.

### Job — `/jobs/<slug>` (por ejemplo `/jobs/907-sign-in-with-github`)

- **Qué haces:** abre una tarjeta del board. Expande **Full artifact** en cualquier documento y
  revisa la tabla **Agent runs**.
- **Qué debes ver:**
  - arriba, en una línea, la etapa, el riesgo, el badge Sample y el título del issue;
  - si el job espera a alguien (**#907** o **#905**), justo debajo un bloque rojo **Waiting on a
    person**: cuánto tiempo lleva esperando, la pregunta concreta en grande, el **Why** (por qué
    lo decidió así la política) y, a la derecha, **What a person can do** con las opciones
    (Approve, Ask for changes con `/factory feedback …`, Reject con `/factory reject …`);
  - al centro, **Timeline**: una sola línea de tiempo por ronda donde cada cambio de etapa va
    seguido del artefacto que lo justificó, con su resumen primero;
  - a la derecha, **Details**, una columna fija mientras bajas: ronda, costo, tokens, duración,
    superficies, autor, repositorio (en una línea, como enlace a GitHub; si el nombre no cabe
    se corta con "…" y el nombre completo aparece al pasar el cursor) y pull request (en el
    celular aparece arriba). El pull request muestra su número (por ejemplo **#917 open**);
    en las muestras no es un enlace, porque ese PR solo existe en los datos de ejemplo;
  - al final, **Agent runs**: la tabla con el modelo, los tokens, el costo y la duración de cada
    agente. La columna **Run** (enlace al run de GitHub Actions) aparece solo cuando existe ese
    enlace, así que en las muestras no se muestra;
  - cada revisor deja hallazgos propios de su especialidad: code (bugs y tests), security
    (cookies, tokens, validación), UX (flujo, foco, estados) y UI (diseño y responsive).
- **Qué significa:** cada decisión queda documentada y es auditable. **#907** escaló a un
  humano porque toca autenticación, que es justo lo que el approver tiene prohibido aprobar
  solo.

### Replay — `/replay`

- **Qué haces:** pulsa **Play**, cambia la velocidad (1x, 4x, 16x) y arrastra la barra a
  cualquier paso.
- **Qué debes ver:** una barra de controles fija arriba (Play, Restart, la barra de pasos y la
  velocidad); debajo, el pipeline sobre el fondo de puntos y dos columnas. Desde antes de dar
  Play ya ves todo lo que va a pasar en gris: a la izquierda la lista de artefactos que se van a
  escribir, y a la derecha la línea de tiempo completa. Conforme avanza el replay, cada paso
  se ilumina y cada artefacto se abre en el momento en que el agente lo escribió.
- **Qué significa:** es la reproducción de un job grabado, sin llamar a ningún modelo ni gastar
  API. `/replay` abre el job más instructivo; `/replay/<slug>` abre cualquier otro.

### Architecture — `/architecture`

- **Qué haces:** pasa el cursor (o toca) cada nodo del diagrama y recorre **One stage, end to
  end** con **Next** o **Play**.
- **Qué debes ver:** los tres planos (GitHub, control plane y data plane) como bandas con su
  nombre a la izquierda y los nodos repartidos en todo el ancho, sobre el fondo de puntos. Las
  líneas unen a los nodos que se comunican y llevan su etiqueta encima (signed webhooks, OIDC
  runner calls, workflow_dispatch, Realtime changes, pg_cron sweep…). Al pasar el cursor por un
  nodo, sus conexiones se encienden en azul con un flujo animado. Si el diagrama no cabe (por
  ejemplo a 1024 px con el sidebar abierto) se desplaza de lado con las flechas junto a **The
  system**; en el celular los planos se apilan y las conexiones aparecen como lista en **How
  they talk**. Debajo, **What it does** en dos columnas: la responsabilidad de la caja
  elegida a la izquierda y la leyenda de los planos a la derecha. Luego la secuencia de una
  etapa en 7 pasos, las decisiones de arquitectura como lista con divisores y los créditos.
- **Qué significa:** es la explicación técnica para un ingeniero. Cada decisión enlaza a su
  registro completo dentro de la app.

### Docs — `/docs/usage` y `/docs/decisions`

- **Qué haces:** abre **Usage guide** en el sidebar y salta entre secciones con el índice de la
  izquierda; luego abre **Decision records**, entra a un registro y usa **Previous** / **Next**
  al final.
- **Qué debes ver:** un índice fijo a la izquierda con las secciones de la guía y todos los ADR (la
  sección que estás leyendo se marca sola mientras bajas) y el texto a un ancho cómodo de
  lectura. En el celular el índice se abre con **Contents**. Cada ADR tiene contexto, decisión,
  alternativas y consecuencias.
- **Qué significa:** las decisiones no se reescriben; si cambia el criterio, se escribe un
  registro nuevo.

### Paleta de comandos — `⌘K` (o `Ctrl+K`)

- **Qué haces:** escribe `905` y pulsa Enter (abre ese job); luego prueba `stats`, `outbox` o
  `review`.
- **Qué debes ver:** los resultados agrupados en **Jobs**, **Pages**, **Stages** y **Docs**. Un
  número de issue o un título exacto aparece primero; `stats` encuentra solo #904 y #905, y
  `outbox` encuentra la decisión de arquitectura del outbox. Si nada coincide, lo dice y sugiere
  qué escribir.
- **Qué significa:** se puede navegar todo sin ratón. El primer `Tab` de cualquier página
  muestra además un enlace "Skip to content".

### Tour guiado — botón **Take the tour** en el Overview

- **Qué haces:** pulsa **Take the tour · 1 min** y avanza con **Next** (o Enter). **Back**
  regresa y **Escape** o la ✕ lo terminan en cualquier momento.
- **Qué debes ver:** seis paradas con una explicación corta cada una: el pipeline, **At a
  glance**, el board, un job (el que espera a una persona), el Replay y Architecture. La parte
  de la que habla se marca con un borde azul y la página cambia sola cuando hace falta.
- **Qué significa:** un reclutador entiende el producto en un minuto sin que nadie se lo
  explique. Nunca se abre solo.

### Página no encontrada

- **Qué haces:** abre una dirección que no existe, por ejemplo `/jobs/no-existe`.
- **Qué debes ver:** "Nothing at this address" y el botón **Open the board**. El servidor
  responde con un 404 real.

---

## 3. Prueba de Realtime

1. Arranca el proyecto (sección 1) y abre <http://localhost:3200/board>. Arriba a la derecha
   debe decir **Live** con un punto verde. **#908 Add keyboard shortcuts** está en **Review**.
2. En el dashboard de Supabase, entra al proyecto **shipyard**. En el menú izquierdo haz clic en
   **SQL Editor** y luego en **+ New query**.
3. Abre el archivo `supabase/snippets/realtime-check.sql`, copia todo su contenido, pégalo en el
   editor y haz clic en **Run**.
   - El script cierra las dos revisiones pendientes de #908 (UX y UI) con PASS, igual que lo
     haría el orquestador, y luego mueve el job a **Approve**. Todo en una sola transacción.
4. Vuelve al board **sin recargar**. En un segundo:
   - **#908** pasa a la columna **Approve**;
   - en el sidebar, **Approve** marca 1 y **Review** 0;
   - aparece un aviso abajo a la derecha.
5. Para dejar las muestras como estaban:

   ```bash
   pnpm --filter @shipyard/db db:reseed-samples
   ```

### La misma prueba, automática

Con la app corriendo con tu `.env.local` (por ejemplo con `pnpm preview:prod`, en el puerto 3200):

```bash
pnpm --filter @shipyard/web e2e:live
```

Abre el board en un navegador, ejecuta el mismo `realtime-check.sql` contra tu base de datos y
comprueba que **#908** pasa de **Review** a **Approve** sin recargar. Restaura las muestras antes
y después, pase lo que pase. Si tu app corre en otro puerto, antepón
`LIVE_BASE_URL=http://localhost:<puerto>`. No forma parte de `pnpm e2e` ni del CI, porque
necesita tu proyecto real.

Si el indicador se queda en **Connecting** u **Offline**, el navegador no alcanza Supabase Realtime: revisa
`NEXT_PUBLIC_SUPABASE_URL` y la publishable key. La página sigue funcionando, solo que no se
actualiza sola.

---

## 4. Guion de presentación de 3 minutos para un reclutador

| Tiempo    | Dónde        | Qué hacer y qué decir                                                                                                                                                                                                              |
| --------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Overview     | "Shipyard es una fábrica de software con IA: un issue de GitHub entra, sale un pull request revisado, y las decisiones delicadas quedan para una persona. Los scripts verifican; los agentes juzgan."                              |
| 0:20–0:45 | Overview     | Señala el pipeline: "Cada etapa tiene un dueño: intake, spec, build, un gate determinista con lint, tests y build, cuatro revisores especializados y un approver. Si algo falla, vuelve al builder, con un máximo de tres rondas." |
| 0:45–1:15 | Board        | Haz clic en **Needs human**: "El estado vive en Postgres y una función de la base de datos rechaza cualquier movimiento ilegal. Los filtros quedan en la URL."                                                                     |
| 1:15–1:45 | Job #907     | Señala el bloque **Waiting on a person**: "Este job tocaba autenticación, así que el approver escaló con una pregunta concreta y las opciones para la persona. Debajo todo es auditable: cada artefacto, revisión, costo y token." |
| 1:45–2:20 | Replay       | Pulsa **Play** a 4x: "Esto es un job grabado reproducido paso a paso, sin gastar API."                                                                                                                                             |
| 2:20–2:50 | Architecture | Pasa por las cajas: "Control plane en Vercel, ejecución en GitHub Actions con identidad OIDC, datos en Supabase con outbox transaccional y webhooks idempotentes. Cada decisión está escrita como ADR."                            |
| 2:50–3:00 | Cierre       | "Es accesible (WCAG 2.2 AA, verificado con axe), responsive desde 320 px y con Lighthouse 100. Los datos de ejemplo siempre están marcados como Sample: las métricas nunca mienten."                                               |

**Antes de empezar:** levanta `pnpm preview:prod` para que cada página abra al instante. Si prefieres que
la app se explique sola, pulsa **Take the tour** en el Overview: recorre las mismas paradas en un
minuto.

**Consejo:** si quieres mostrar el tiempo real en vivo, haz la prueba de la sección 3 entre el
Board y el Job (añade unos 30 segundos).

---

## 5. Qué funciona hoy y qué viene

| Área                                                                         | Estado  |
| ---------------------------------------------------------------------------- | ------- |
| Reglas del dominio, base de datos, seguridad (RLS) y datos de muestra        | Hecho   |
| Dashboard: Overview, Board, Job, Replay, Architecture, Docs y tiempo real    | Hecho   |
| GitHub App, webhooks, API del runner y procesamiento del outbox              | Fase 5  |
| Playground "Focus", factory kit y agente de intake en vivo                   | Fase 6  |
| Pipeline completo hasta merge o needs human, con los 6 escenarios reales     | Fase 7  |
| "Try it" público y panel del operador                                        | Fase 8  |
| Endurecimiento para producción: CSP, rate limits, runbooks y métricas reales | Fase 9  |
| README final, GIF, case study y guion de video                               | Fase 10 |

Los pasos manuales pendientes (GitHub App, repositorio del playground, variables en Vercel,
`ANTHROPIC_API_KEY`, OAuth de GitHub en Supabase y los secretos del cron en Vault) se guían uno
por uno al final, como acordamos.
