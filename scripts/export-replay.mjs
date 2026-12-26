#!/usr/bin/env node
// Saves a recorded job as JSON (format shipyard.replay/v1), read from the public export endpoint,
// so it needs no keys and works against any deployment.
//   pnpm export:replay <slug>                       -> replays/<slug>.replay.json from production
//   pnpm export:replay <slug> --from <url> --out <file>
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { parseArgs } from "node:util"

const DEFAULT_ORIGIN = "https://shipyard-steel.vercel.app"
const SLUG = /^[a-z0-9-]{1,120}$/

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { from: { type: "string" }, out: { type: "string" } },
})
const [slug] = positionals
if (!slug || !SLUG.test(slug)) {
  fail("Usage: pnpm export:replay <slug> [--from <url>] [--out <file>]  (slug like 907-sign-in)")
}

let origin
try {
  origin = new URL(values.from ?? process.env.SHIPYARD_URL ?? DEFAULT_ORIGIN).origin
} catch {
  fail(`Not a URL: ${values.from ?? process.env.SHIPYARD_URL}`)
}

const url = `${origin}/api/replays/${slug}`
let response
try {
  response = await fetch(url, { headers: { accept: "application/json" } })
} catch (error) {
  fail(`Could not reach ${origin}: ${error instanceof Error ? error.message : String(error)}`)
}
const body = await response.json().catch(() => null)
if (!response.ok) {
  fail(`${url} answered ${response.status}: ${body?.error?.message ?? response.statusText}`)
}
if (body?.format !== "shipyard.replay/v1") fail(`${url} did not return a Shipyard replay.`)

// Relative to where pnpm was run, not to this package.
const out = resolve(
  process.env.INIT_CWD ?? process.cwd(),
  values.out ?? `replays/${slug}.replay.json`,
)
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, `${JSON.stringify(body, null, 2)}\n`)
console.log(
  `Saved #${body.job.issueNumber} (${body.frames.length} steps, ${body.artifacts.length} artifacts) to ${out}`,
)

function fail(message) {
  console.error(message)
  process.exit(1)
}
