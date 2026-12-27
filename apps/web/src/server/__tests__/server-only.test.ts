import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const SERVER_DIR = fileURLToPath(new URL("..", import.meta.url))

/** Every non-test TypeScript module under src/server. */
function serverModules(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : serverModules(path)
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : []
  })
}

describe("server modules", () => {
  // The guard makes the build fail if a Client Component ever imports one of these modules,
  // so secrets and the database client can never reach the browser bundle.
  it("all import server-only", () => {
    const modules = serverModules(SERVER_DIR)
    const unguarded = modules
      .filter((path) => !/^import "server-only"$/m.test(readFileSync(path, "utf8")))
      .map((path) => relative(SERVER_DIR, path))

    expect(modules.length).toBeGreaterThan(30)
    expect(unguarded).toEqual([])
  })
})
