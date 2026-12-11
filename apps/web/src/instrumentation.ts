// Runs once when the server boots: env validation fails fast here instead of on first request.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { logger } = await import("./server/logger")
  logger.info({ event: "boot" }, "shipyard control plane started")
}
