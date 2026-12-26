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

- **Qué haces:** lee el titular, pasa el cursor por un punto de **The line**, haz clic en una
  métrica (por ejemplo **Waiting on a person**) y pulsa **Take the tour · 1 min**.
- **Qué debes ver:**
  - a la izquierda, el titular con **Watch a replay**, **Open the live board** y **Take the
    tour**;
  - a la derecha, **The line**: siete paradas (Intake → Merge) con un punto por cada job en
    curso. Al pasar el cursor, el punto dice qué job es, en qué etapa está y desde hace cuánto;
    al hacer clic abre el job. Debajo, la leyenda de las marcas (**Working**, **Queued**,
    **Done**, **Failed or closed**), los jobs en curso por nombre y, en el espacio que queda, los
    últimos resultados con su etapa y hace cuánto. Al final, **Last move** con el último cambio.
    Un job nunca aparece dos veces: el de **Last move** no se repite en la lista. Si no hay nada
    en curso, una sola línea lo dice ("No jobs in flight · Label an issue with factory to
    start"). En pantalla ancha, The line termina exactamente a la altura de los botones;
  - una franja con cuatro números: **In flight**, **Waiting on a person** (con su desglose, por
    ejemplo "1 decision · 1 missing info"), **Merged** y **Spend** (el gasto contra el tope de
    5 USD). Los tres primeros son enlaces: llevan al board filtrado o a la bandeja **Waiting**;
  - **Results from real jobs**: "No real jobs yet" mientras no haya jobs reales terminados;
  - abajo, **Recent jobs** (los cinco últimos, como una tabla: título a la izquierda y riesgo,
    etapa, costo y tiempo en columnas fijas) y **Waiting on a person** con lo que pregunta cada
    job. En pantallas de unos 1540 px o más van lado a lado, con las filas a la misma altura; si
    esperan menos de cinco jobs, las filas libres explican cómo responde una persona. En
    pantallas más angostas se apilan a todo el ancho, para que ningún título se corte;
  - al final, **How it works** en cuatro pasos a todo el ancho (2×2 en tablet, apilados en el
    celular).
- **Nombres:** **Needs human** es la etapa donde el approver pide una decisión; **Needs info**
  es cuando intake le pregunta algo al autor. **Waiting on a person** suma las dos.
- **Qué significa:** las métricas de resultados cuentan solo jobs reales, nunca las muestras.

### Board — `/board`

- **Qué haces:** haz clic en una etapa del pipeline para filtrar (y otra vez para quitarlo).
  Pasa el cursor por una etapa: las tarjetas de las otras columnas se atenúan. Luego prueba el
  teclado: `j` y `k` recorren las tarjetas, `Enter` abre la elegida, `/` lleva a la búsqueda y
  `Esc` limpia todos los filtros.
- **Qué debes ver:**
  - el pipeline a todo el ancho, con el lazo ámbar "back to Builder on a fail or changes · up to
    3 rounds";
  - una barra con la búsqueda, los filtros **Risk**, **Surface** y **Outcome** como píldoras (la
    que está activa se resalta y tiene su propia ✕) y el interruptor **Show sample jobs**;
  - la línea "Empty right now: Spec · Build · Gate · Approve", los atajos `j k move · ↵ open ·
esc clear` y cuántos jobs se muestran;
  - solo las etapas con jobs como columnas, repartidas en todo el ancho y separadas por líneas
    finas. **Todas las tarjetas miden exactamente lo mismo**, a cualquier ancho: el título ocupa
    siempre dos líneas, la pregunta otras dos y la fila de abajo (autor, costo, tiempo, PR) queda
    pegada al fondo. **#905** en **Intake** con **Needs info** y "Asks the author: …"; **#907** en
    **Needs human** con "Asks: …": el rojo va solo en el borde y la marca de la tarjeta, nunca en
    el fondo de la columna. Al pasar el cursor por esa línea se lee la pregunta completa;
  - en pantallas anchas (1920 px o más), la etapa con más trabajo reparte sus tarjetas en dos o
    más pistas en lugar de estirarlas: ninguna tarjeta pasa de unos 400 px de ancho;
  - en el celular, solo la búsqueda queda visible y el resto de filtros se abre con
    **Filters**. El primer job se ve sin bajar.
- **Qué significa:** el board es el estado real de la base de datos. Los filtros viven en la
  URL, así que una vista filtrada se puede compartir.

### Job — `/jobs/<slug>` (por ejemplo `/jobs/907-sign-in-with-github`)

- **Qué haces:** abre una tarjeta del board. Recorre las pestañas con el ratón o con las
  flechas del teclado, copia el id o el enlace con los dos botones junto a **Replay this job**
  y pasa el cursor (o el foco con `Tab`) por una hora de la línea de tiempo.
- **Qué debes ver:**
  - arriba, la etapa, el badge Sample y el título;
  - si el job espera a alguien (**#907** o **#905**), un bloque rojo **Waiting on a person**: la
    pregunta concreta, el **Why**, la acción principal y, a la derecha, **What a person can do**
    (Approve, Ask for changes con `/factory feedback …`, Reject con `/factory reject …`);
  - las pestañas **Timeline**, **Spec**, **Diff**, **Gate**, **Reviews** y **Cost**, cada una
    con su número. La pestaña elegida queda en la URL (`?tab=spec`), así que un enlace abre
    justo esa parte;
  - en **Timeline**, cada cambio de etapa con su hora relativa ("12m ago"); al pasar el cursor
    aparece la hora exacta en tu zona horaria y en UTC. En pantalla ancha, la línea de tiempo va
    a la izquierda y el artefacto elegido se abre completo a su lado; en pantallas angostas, al
    abrir un evento se lee su resumen justo debajo;
  - en **Spec**, **Gate** y **Reviews**, cada artefacto completo: el encabezado (`DECISION`,
    `RISK`, `GATE`…) como una tablita y después el texto;
  - en **Cost**, la tabla **Agent runs** con el modelo, los tokens, el costo y la duración;
  - a la derecha, **Details**, fijo mientras bajas: estado, riesgo, ronda, costo, tokens, tiempo,
    superficies, autor, repositorio, pull request y preview.
- **Qué significa:** cada decisión queda documentada y es auditable. **#907** escaló porque toca
  autenticación, que el approver nunca aprueba solo.

### Waiting — `/waiting`

- **Qué haces:** abre **Waiting** en el sidebar. Recorre la lista con `j` y `k` y abre el job con
  `Enter`.
- **Qué debes ver:** a la izquierda, cada job que espera a una persona, el que lleva más tiempo
  primero, con su motivo ("Needs info from the author", "Needs a decision" o "Needs a retry") y
  cuánto lleva esperando. A la derecha, el elegido: la pregunta, por qué se detuvo, qué puede
  hacer una persona y los botones **Open the job**, **Pull request** (en jobs reales) y
  **Replay**. El elegido queda en la URL (`?job=…`). En pantalla ancha, una tercera columna,
  **How a person answers**, explica las cuatro formas de responder (contestar en el issue,
  `/factory feedback`, mergear el PR, `/factory retry` o `/factory reject`). La lista y el detalle
  ocupan toda la altura de la ventana. Si nadie espera, lo dice: "Nobody is waiting".
- **Qué significa:** es la bandeja de entrada de la persona que supervisa la fábrica.

### Replay — `/replay`

- **Qué haces:** pulsa **Play** (o la barra espaciadora), cambia la velocidad (**1x**, **2x**,
  **4x**) y avanza o retrocede paso a paso con `←` y `→`. Copia la URL en un paso cualquiera y
  ábrela en otra pestaña.
- **Qué debes ver:** la barra de controles fija arriba; debajo, el pipeline sobre el fondo de
  puntos, la lista de artefactos (en gris los que faltan) y la línea de tiempo completa. Cada
  paso se ilumina al llegar y cada artefacto se abre cuando su agente lo escribió. La URL lleva
  el paso (`?step=7`) y un enlace compartido abre justo en ese momento.
- **Qué significa:** es un job grabado reproducido sin llamar a ningún modelo ni gastar API.
- **Exportarlo:** `pnpm export:replay 907-sign-in-with-github` guarda ese mismo job como JSON
  (formato `shipyard.replay/v1`: pasos, ejecuciones y artefactos) en
  `replays/907-sign-in-with-github.replay.json`. Lo lee de producción por
  `/api/replays/<slug>`, así que no necesita llaves. Con `--from http://localhost:3200` lo
  toma de tu copia local y con `--out <archivo>` eliges dónde guardarlo.

### Architecture — `/architecture`

- **Qué haces:** pasa el cursor (o el foco) por el nombre de un plano (**GitHub**, **Control
  plane**, **Data plane**) y después por cada nodo. Recorre **One stage, end to end** con
  **Next** o **Play**.
- **Qué debes ver:** los tres planos como bandas con los nodos repartidos en todo el ancho. Al
  señalar un plano, sus nodos quedan encendidos, los demás se atenúan y una línea arriba explica
  su papel (por ejemplo "Data plane · The record: jobs, runs, artifacts and the event log…").
  Al señalar un nodo, sus conexiones se encienden en violeta con un flujo animado y **What it
  does** explica su responsabilidad. En el celular los planos se apilan y las conexiones salen
  como lista en **How they talk**. **What it does** va en dos columnas en pantalla ancha. Debajo,
  la secuencia de una etapa en 7 pasos, las decisiones de arquitectura y los créditos (**Inspired
  by** y **Built as**).
- **Qué significa:** es la explicación técnica para un ingeniero. Cada decisión enlaza a su
  registro completo.

### Docs — `/docs/usage` y `/docs/decisions`

- **Qué haces:** abre **Usage guide** en el sidebar y salta entre secciones con el índice de la
  izquierda; luego abre **Decision records**, entra a un registro y usa **Previous** / **Next**
  al final.
- **Qué debes ver:** un índice fijo a la izquierda con las secciones de la guía y todos los ADR (la
  sección que estás leyendo se marca sola mientras bajas) y el texto a un ancho cómodo de
  lectura. En pantallas de 1280 px o más, la guía queda a la izquierda y los ADR en una
  columna propia a la derecha, para que no sobre espacio a los lados del texto; en monitores muy
  anchos esa columna de ADR se reparte en varias. Los bloques de
  código que no caben se desplazan de lado y también se alcanzan con `Tab`. En el celular el índice se abre con **Contents**. Cada ADR tiene contexto, decisión,
  alternativas y consecuencias.
- **Qué significa:** las decisiones no se reescriben; si cambia el criterio, se escribe un
  registro nuevo.

### Paleta de comandos — `⌘K` (o `Ctrl+K`)

- **Qué haces:** escribe `905` y pulsa Enter (abre ese job). Vuelve a abrir la paleta: arriba
  está **Recent** con lo último que abriste. Escribe `sidebar` y elige **Toggle the sidebar**;
  escribe `keybaord` (con la errata) y verás que encuentra igual **#908 Add keyboard
  shortcuts**. En el celular, la paleta se abre con la lupa de la barra superior.
- **Qué debes ver:** los resultados agrupados en **Jobs**, **Pages**, **Stages**, **Docs** y
  **Actions**; cada acción muestra su atajo (por ejemplo `⌘ B`). Un número de issue o un título
  exacto aparece primero; las palabras cortas tienen que coincidir exactas, así que `stats`
  nunca encuentra "Spec". Abajo, la ayuda `↑ ↓ move · ↵ open · esc close`.
- **Qué significa:** todo se puede hacer sin ratón. El primer `Tab` de cualquier página muestra
  además un enlace "Skip to content".

### Tour guiado — botón **Take the tour** en el Overview

- **Qué haces:** pulsa **Take the tour · 1 min** y avanza con **Next** (o Enter). **Back**
  regresa y **Escape** o la ✕ lo terminan en cualquier momento.
- **Qué debes ver:** seis paradas con una explicación corta cada una: el pipeline, las métricas, el board, un job (el que espera a una persona), el Replay y Architecture. La parte
  de la que habla se marca con un borde azul y la página cambia sola cuando hace falta.
- **Qué significa:** un reclutador entiende el producto en un minuto sin que nadie se lo
  explique. Nunca se abre solo.

### Try it — `/try`

Para que cualquier persona pruebe la fábrica de verdad, sin escribir nada libre.

1. Arriba, **The factory now** dice si la fábrica acepta pedidos (**Open** o **Paused**), cuántos
   pedidos hubo en las últimas 24 horas (máximo 20 en total) y cuándo puedes pedir otro. Las
   horas salen en tu zona horaria y en relativo ("in 23 h"); al pasar el cursor se ve la hora
   exacta en UTC.
2. Haz clic en **Sign in with GitHub**. GitHub te pide permiso una vez y vuelves a `/try`.
   Shipyard solo guarda tu login, tu id de GitHub y el pedido que elegiste.
3. Elige uno de los 6 pedidos curados (dos columnas en escritorio, tres en pantallas de 1920 px o
   más y una en tablet y celular) y haz clic en **Open the issue**. Ninguno viene elegido de antemano:
   el botón se activa solo cuando eliges uno. Lo esperado: Shipyard
   abre el issue en el playground con su propia cuenta, tu login aparece en el issue y, en unos
   segundos, aparece **Follow the job** para ver el job en vivo.
4. El pedido **Upload tasks to a remote server** está fuera de alcance a propósito: intake lo
   rechaza y explica por qué, para mostrar el control humano.
5. Un segundo pedido en menos de 24 horas se bloquea con un mensaje que dice a qué hora puedes
   volver. Si la fábrica está pausada o sin presupuesto, el botón explica eso mismo.

### Operator — `/operator`

Solo para la cuenta de `OPERATOR_GITHUB_LOGIN` (la tuya). Cualquier otra cuenta ve
"Only the operator can open this page" y ningún dato.

1. **Now**: si la fábrica admite jobs, cuántos corren contra la concurrencia, el gasto de hoy y
   el total contra su tope, y los pedidos de Try it de las últimas 24 horas.
2. **Controls**: **Pause the factory** / **Resume the factory** (el kill switch), la
   concurrencia (1–20), el presupuesto diario y el tope total. Cada cambio se guarda solo y queda
   registrado con tu login. Al reanudar, los jobs en cola entran en seguida.
3. **Dead effects**: llamadas a GitHub que fallaron todos sus intentos, con **Retry** para
   devolverlas a la cola.
4. **Recent deliveries**: los últimos webhooks que envió GitHub y su estado.

Los cambios solo se aplican en el deployment de producción; en local o en un preview la página
lo dice y no toca nada.

### Página no encontrada y error

- **Qué haces:** abre una dirección que no existe, por ejemplo `/jobs/no-existe`.
- **Qué debes ver:** "Nothing at this address" y el botón **Open the board**. El servidor
  responde con un 404 real. Si una página falla al cargar, verás "This page could not load"
  con **Try again** y **Back to the overview**.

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
| 1:45–2:20 | Replay       | Pulsa **Play** a 4x (o la barra espaciadora): "Esto es un job grabado reproducido paso a paso, sin gastar API."                                                                                                                    |
| 2:20–2:50 | Architecture | Pasa por las cajas: "Control plane en Vercel, ejecución en GitHub Actions con identidad OIDC, datos en Supabase con outbox transaccional y webhooks idempotentes. Cada decisión está escrita como ADR."                            |
| 2:50–3:00 | Cierre       | "Es accesible (WCAG 2.2 AA, verificado con axe), responsive desde 320 px y con Lighthouse 100. Los datos de ejemplo siempre están marcados como Sample: las métricas nunca mienten."                                               |

**Antes de empezar:** levanta `pnpm preview:prod` para que cada página abra al instante. Si prefieres que
la app se explique sola, pulsa **Take the tour** en el Overview: recorre las mismas paradas en un
minuto.

**Consejo:** si quieres mostrar el tiempo real en vivo, haz la prueba de la sección 3 entre el
Board y el Job (añade unos 30 segundos).

---

## 5. Qué funciona hoy y qué viene

| Área                                                                           | Estado  |
| ------------------------------------------------------------------------------ | ------- |
| Reglas del dominio, base de datos, seguridad (RLS) y datos de muestra          | Hecho   |
| Dashboard: Overview, Board, Job, Replay, Architecture, Docs y tiempo real      | Hecho   |
| GitHub App, webhooks, API del runner y procesamiento del outbox                | Hecho   |
| Playground "Focus", factory kit y agente de intake en vivo                     | Hecho   |
| Pipeline completo hasta merge o needs human, con los 6 escenarios reales       | Hecho   |
| "Try it" público y panel del operador                                          | Hecho   |
| Layout fluido sin huecos de 320 a 2560 px, tarjetas del board del mismo tamaño | Hecho   |
| Endurecimiento para producción: CSP, rate limits, runbooks y métricas reales   | Fase 9  |
| README final, GIF, case study y guion de video                                 | Fase 10 |

El único paso pagado pendiente, `ANTHROPIC_API_KEY` para el cliente de modelo real, se deja
para el final de la Fase 10, con su costo estimado y tu confirmación antes de activarlo.
