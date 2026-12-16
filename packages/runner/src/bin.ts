import { defaultIo, main } from "./cli"

// Entry point of the bundled `factory/runner.mjs`.
main(process.argv.slice(2), defaultIo()).then(
  (code) => {
    process.exitCode = code
  },
  (error: unknown) => {
    process.stderr.write(`runner: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 1
  },
)
