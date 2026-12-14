#!/usr/bin/env node
// Runs the pinned Supabase CLI with credentials from apps/web/.env.local, so secrets never go
// on the command line or into shell history. Never prints a secret.
//   pnpm sb link            -> links this repo to the project in NEXT_PUBLIC_SUPABASE_URL
//   pnpm sb db push ...     -> any other CLI command, unchanged
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"

const envFile = fileURLToPath(new URL("../apps/web/.env.local", import.meta.url))
if (!existsSync(envFile)) fail("apps/web/.env.local not found. Copy .env.example and fill it in.")
process.loadEnvFile(envFile)

const { SUPABASE_ACCESS_TOKEN, DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL } = process.env
if (!SUPABASE_ACCESS_TOKEN) fail("SUPABASE_ACCESS_TOKEN is empty in apps/web/.env.local.")
if (!DATABASE_URL) fail("DATABASE_URL is empty in apps/web/.env.local.")

const ref = /^https:\/\/([a-z]{20})\.supabase\.co\/?$/.exec(NEXT_PUBLIC_SUPABASE_URL ?? "")?.[1]
if (!ref) fail("NEXT_PUBLIC_SUPABASE_URL must look like https://<20-letter-ref>.supabase.co")

const password = decodeURIComponent(new URL(DATABASE_URL).password)
const args = process.argv.slice(2)
const cliArgs = args[0] === "link" && args.length === 1 ? ["link", "--project-ref", ref] : args

const result = spawnSync("pnpm", ["exec", "supabase", ...cliArgs], {
  stdio: "inherit",
  env: { ...process.env, SUPABASE_ACCESS_TOKEN, SUPABASE_DB_PASSWORD: password },
})
process.exit(result.status ?? 1)

function fail(message) {
  console.error(`sb: ${message}`)
  process.exit(1)
}
