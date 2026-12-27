#!/usr/bin/env node
// Runs the dashboard locally with no accounts and no keys: an in-memory Postgres (PGlite) with
// every migration and the sample jobs, and the Next.js dev server pointed at it. Nothing here can
// reach GitHub or a Supabase project: the factory does not act, and Realtime points nowhere.
//   pnpm sandbox                 -> http://localhost:3200
//   SANDBOX_PORT=3300 pnpm sandbox
import { spawn } from "node:child_process"

const PORT = Number(process.env.SANDBOX_PORT ?? 3200)
const DB_PORT = Number(process.env.SANDBOX_DB_PORT ?? 54339)
const SITE = `http://localhost:${String(PORT)}`
// A child that ignores SIGTERM this long is killed.
const KILL_AFTER_MS = 5000
const children = []

function run(name, args, env) {
  const child = spawn("pnpm", args, {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    // Its own process group, so stopping it also stops what pnpm started under it.
    detached: true,
  })
  children.push(child)
  const prefix = (chunk) =>
    chunk
      .toString()
      .split("\n")
      .filter(Boolean)
      .map((line) => `[${name}] ${line}`)
      .join("\n") + "\n"
  child.stdout.on("data", (chunk) => process.stdout.write(prefix(chunk)))
  child.stderr.on("data", (chunk) => process.stderr.write(prefix(chunk)))
  child.on("exit", (code) => {
    if (!stopping) stop(code ?? 1, `${name} exited with code ${String(code)}.`)
  })
  return child
}

let stopping = false
function stop(code, message) {
  stopping = true
  if (message) process.stderr.write(`${message}\n`)
  signalAll("SIGTERM")
  setTimeout(() => signalAll("SIGKILL"), KILL_AFTER_MS).unref()
  process.exitCode = code
}

/** Signals each child's whole process group, which also reaches what pnpm started. */
function signalAll(signal) {
  for (const child of children) {
    if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) continue
    try {
      process.kill(-child.pid, signal)
    } catch {
      // The group is already gone.
    }
  }
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => stop(0))

process.stdout.write("Starting the in-memory database (migrations and sample jobs, about 20 s)…\n")
const db = run("db", ["--filter", "@shipyard/db", "e2e:db"], { E2E_DB_PORT: String(DB_PORT) })

// The ready line can arrive split across chunks, so it is looked for in what arrived so far.
let dbOutput = ""
db.stdout.on("data", function onReady(chunk) {
  dbOutput += chunk.toString()
  if (!dbOutput.includes("database ready")) return
  db.stdout.off("data", onReady)
  if (stopping) return
  run("web", ["--filter", "@shipyard/web", "exec", "next", "dev", "--port", String(PORT)], {
    // Values set here win over any .env.local, so a local key file is never used.
    SHIPYARD_DIST_DIR: ".next-sandbox",
    // The factory acts only in production or when SHIPYARD_ACT is 1, so with both pinned here
    // no GitHub key in .env.local is ever used.
    VERCEL_ENV: "development",
    SHIPYARD_ACT: "0",
    DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${String(DB_PORT)}/postgres`,
    // The in-memory server handles one connection at a time.
    DATABASE_POOL_MAX: "1",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54399",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_sandbox",
    NEXT_PUBLIC_SITE_URL: SITE,
  })
  process.stdout.write(`Sandbox ready soon at ${SITE} (Ctrl+C stops both servers).\n`)
})
