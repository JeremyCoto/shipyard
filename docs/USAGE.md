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

4. Compila todo:

   ```bash
   pnpm build
   ```

5. Sirve la versión de producción en <http://localhost:3000>:

   ```bash
   pnpm --filter web start
   ```

   Para cambiar otro puerto: `pnpm --filter web start --port 3200`.

6. Para desarrollar (recarga al guardar), usa el servidor de desarrollo:

   ```bash
   pnpm --filter web dev
   ```

### Comprobar que todo está bien

| Comando                                  | Qué comprueba                                                         |
| ---------------------------------------- | --------------------------------------------------------------------- |
| `pnpm lint`                              | Reglas de código y de fronteras entre paquetes                        |
| `pnpm typecheck`                         | Tipos de TypeScript en modo estricto                                  |
| `pnpm test`                              | Tests unitarios y de base de datos (en un Postgres en memoria)        |
| `pnpm e2e`                               | Pruebas en navegador (Chromium y WebKit), accesibilidad y capturas    |
| `pnpm knip`                              | Código y dependencias sin usar                                        |
| `pnpm --filter @shipyard/db test:remote` | Tu proyecto real de Supabase: extensiones, cron, Realtime, RLS y seed |

---

## 2. Recorrido por cada página

Todas las páginas comparten el mismo marco:

- **Sidebar (izquierda):** las páginas; debajo, **Pipeline** con cada etapa y cuántos jobs hay
  en ella; al final, **Resources** con la guía y las decisiones de arquitectura. **Source code**
  aparece en gris con el aviso "Available when the repo is public" hasta que el repositorio sea
  público. Se oculta con el botón de arriba a la izquierda o con `⌘B`.
- **Barra superior:** dónde estás (migas de pan), el indicador **Live** y la búsqueda que abre
  la paleta de comandos.
- **En el celular:** el sidebar se vuelve un menú (ícono de tres líneas arriba a la izquierda).

### Overview — `/`

- **Qué haces:** lee el título, haz clic en una etapa del diagrama (por ejemplo **Needs
  human**) y prueba **Watch a replay**.
- **Qué debes ver:** la página está hecha de franjas a todo el ancho separadas por líneas finas,
  sin tarjetas grandes:
  - arriba, el título en una línea con los botones **Watch a replay** y **Open the live board**;
  - **The line right now**: el diagrama del pipeline sobre un fondo de puntos, con un número en
    cada etapa;
  - **Results from real jobs**: el estado vacío "No real jobs yet" y, en una sola fila, lo que
    medirá cada métrica;
  - abajo, dos columnas: a la izquierda **Recent jobs** como lista de filas (todos con el badge
    **Sample**); a la derecha **Needs a person** (los jobs que esperan a alguien) y **How it
    works** en cuatro pasos.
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
  - debajo, una sola fila con la búsqueda, los filtros, **Show sample jobs** y el texto
    "Showing 8 of 8 jobs";
  - las 8 columnas separadas por líneas finas. Las que están vacías se pliegan en una franja
    angosta con el nombre en vertical, para dejar espacio a las que tienen trabajo;
  - **#905** en **Intake** con el badge **Needs info**: está esperando la respuesta del autor.
    **Needs human** se resalta en rojo cuando tiene un job. La URL cambia con cada filtro.
- **Qué significa:** el board es el estado real de la base de datos. Como los filtros viven en
  la URL, puedes compartir una vista filtrada. Si las columnas no caben, se desplazan de lado
  dentro de su propia zona (con las flechas de la barra) y la página nunca se corta.

### Job — `/jobs/<slug>` (por ejemplo `/jobs/907-sign-in-with-github`)

- **Qué haces:** abre una tarjeta del board. Expande **Full artifact** en cualquier documento y
  revisa la tabla **Agent runs**.
- **Qué debes ver:**
  - arriba, en una línea, la etapa, el riesgo, el badge Sample y el título del issue;
  - al centro, **Timeline**: una sola línea de tiempo por ronda donde cada cambio de etapa va
    seguido del artefacto que lo justificó, con su resumen primero;
  - a la derecha, **Details**, una columna fija mientras bajas: ronda, costo, tokens, duración,
    superficies, autor, repositorio y pull request (en el celular aparece arriba);
  - al final, **Agent runs**: la tabla con el modelo, los tokens, el costo y la duración de cada
    agente.
- **Qué significa:** cada decisión queda documentada y es auditable. **#907** escaló a un
  humano porque toca autenticación, que es justo lo que el approver tiene prohibido aprobar
  solo.

### Replay — `/replay`

- **Qué haces:** pulsa **Play**, cambia la velocidad (1x, 4x, 16x) y arrastra la barra a
  cualquier paso.
- **Qué debes ver:** una barra de controles fija arriba (Play, Restart, la barra de pasos y la
  velocidad); debajo, el pipeline sobre el fondo de puntos y, en dos columnas, los artefactos
  apareciendo cuando el agente los escribió (izquierda) junto a la tarjeta y la línea de tiempo
  avanzando paso a paso (derecha).
- **Qué significa:** es la reproducción de un job grabado, sin llamar a ningún modelo ni gastar
  API. `/replay` abre el job más instructivo; `/replay/<slug>` abre cualquier otro.

### Architecture — `/architecture`

- **Qué haces:** pasa el cursor (o toca) cada caja del diagrama y recorre **One stage, end to
  end** con **Next** o **Play**.
- **Qué debes ver:** los tres planos (GitHub, control plane y data plane) a todo el ancho sobre
  el fondo de puntos. Debajo, **What it does** en dos columnas: la responsabilidad de la caja
  elegida a la izquierda y la leyenda de los planos a la derecha. Luego la secuencia de una
  etapa en 7 pasos, las 12 decisiones como lista con divisores y los créditos.
- **Qué significa:** es la explicación técnica para un ingeniero. Cada decisión enlaza a su
  registro completo dentro de la app.

### Docs — `/docs/usage` y `/docs/decisions`

- **Qué haces:** abre **Usage guide** en el sidebar y salta entre secciones con el índice de la
  izquierda; luego abre **Decision records**, entra a un registro y usa **Previous** / **Next**
  al final.
- **Qué debes ver:** un índice fijo a la izquierda con las secciones de la guía y los 12 ADR (la
  sección que estás leyendo se marca sola mientras bajas) y el texto a un ancho cómodo de
  lectura. En el celular el índice se abre con **Contents**. Cada ADR tiene contexto, decisión,
  alternativas y consecuencias.
- **Qué significa:** las decisiones no se reescriben; si cambia el criterio, se escribe un
  registro nuevo.

### Paleta de comandos — `⌘K` (o `Ctrl+K`)

- **Qué haces:** escribe "board" o "needs" y pulsa Enter.
- **Qué debes ver:** un panel translúcido con páginas, etapas y documentos.
- **Qué significa:** se puede navegar todo sin ratón. El primer `Tab` de cualquier página
  muestra además un enlace "Skip to content".

### Página no encontrada

- **Qué haces:** abre una dirección que no existe, por ejemplo `/jobs/no-existe`.
- **Qué debes ver:** "Nothing at this address" y el botón **Open the board**. El servidor
  responde con un 404 real.

---

## 3. Prueba de Realtime

1. Arranca el proyecto (sección 1) y abre <http://localhost:3000/board>. Arriba a la derecha
   debe decir **Live** con un punto verde. **#908 Add keyboard shortcuts** está en **Review**.
2. En el dashboard de Supabase, entra al proyecto **shipyard**. En el menú izquierdo haz clic en
   **SQL Editor** y luego en **+ New query**.
3. Abre el archivo `supabase/snippets/realtime-demo.sql`, copia todo su contenido, pégalo en el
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

Si el indicador se queda en **Reconnecting**, el navegador no alcanza Supabase Realtime: revisa
`NEXT_PUBLIC_SUPABASE_URL` y la publishable key. La página sigue funcionando, solo que no se
actualiza sola.

---

## 4. Guion de demo de 3 minutos para un reclutador

| Tiempo    | Dónde        | Qué hacer y qué decir                                                                                                                                                                                                              |
| --------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Overview     | "Shipyard es una fábrica de software con IA: un issue de GitHub entra, sale un pull request revisado, y las decisiones delicadas quedan para una persona. Los scripts verifican; los agentes juzgan."                              |
| 0:20–0:45 | Overview     | Señala el pipeline: "Cada etapa tiene un dueño: intake, spec, build, un gate determinista con lint, tests y build, cuatro revisores especializados y un approver. Si algo falla, vuelve al builder, con un máximo de tres rondas." |
| 0:45–1:15 | Board        | Haz clic en **Needs human**: "El estado vive en Postgres y una función de la base de datos rechaza cualquier movimiento ilegal. Los filtros quedan en la URL."                                                                     |
| 1:15–1:45 | Job #907     | "Aquí todo es auditable: cada artefacto, cada revisión, el costo y los tokens de cada agente. Este job tocaba autenticación, así que el approver escaló con una pregunta concreta para el humano."                                 |
| 1:45–2:20 | Replay       | Pulsa **Play** a 4x: "Esto es un job grabado reproducido paso a paso, sin gastar API."                                                                                                                                             |
| 2:20–2:50 | Architecture | Pasa por las cajas: "Control plane en Vercel, ejecución en GitHub Actions con identidad OIDC, datos en Supabase con outbox transaccional y webhooks idempotentes. Cada decisión está escrita como ADR."                            |
| 2:50–3:00 | Cierre       | "Es accesible (WCAG 2.2 AA, verificado con axe), responsive desde 320 px y con Lighthouse 100. Los datos de ejemplo siempre están marcados como Sample: las métricas nunca mienten."                                               |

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
| Demo pública "Try it" y panel del operador                                   | Fase 8  |
| Endurecimiento para producción: CSP, rate limits, runbooks y métricas reales | Fase 9  |
| README final, GIF, case study y guion de video                               | Fase 10 |

Los pasos manuales pendientes (GitHub App, repositorio del playground, variables en Vercel,
`ANTHROPIC_API_KEY`, OAuth de GitHub en Supabase y los secretos del cron en Vault) se guían uno
por uno al final, como acordamos.
