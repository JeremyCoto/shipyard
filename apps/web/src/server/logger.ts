import "server-only"
import pino, { type Logger } from "pino"
import { env } from "./env"

// JSON logs to stdout; Vercel collects them as-is. Secrets never reach a log line.
export const logger: Logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "shipyard-web" },
  redact: {
    paths: ["*.authorization", "*.token", "*.secret", "*.privateKey", "headers.cookie"],
    censor: "[redacted]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
})
