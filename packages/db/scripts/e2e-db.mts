// Serves an in-memory Postgres (PGlite) over the wire protocol with every migration and the
// seed applied, so end-to-end tests read deterministic data and never touch a real project.
import { readFileSync } from "node:fs"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { SEED_PATH } from "../src/test/migrations"
import { createTestDatabase } from "../src/test/pglite"

const port = Number(process.env.E2E_DB_PORT ?? 54329)
const database = await createTestDatabase()
await database.pg.exec(readFileSync(SEED_PATH, "utf8"))

const server = new PGLiteSocketServer({
  db: database.pg,
  port,
  host: "127.0.0.1",
  maxConnections: 20,
})
await server.start()
process.stdout.write(`e2e database ready on 127.0.0.1:${String(port)}\n`)

const shutdown = async () => {
  await server.stop()
  await database.close()
  process.exit(0)
}
process.on("SIGINT", () => void shutdown())
process.on("SIGTERM", () => void shutdown())
