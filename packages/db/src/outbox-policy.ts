/** After this many failed attempts an outbox row is dead and its job goes to a human. */
export const OUTBOX_MAX_ATTEMPTS = 5

const BASE_DELAY_MS = 2_000
const MAX_DELAY_MS = 5 * 60_000

/**
 * Exponential backoff with full jitter: a random delay in [0, min(cap, base · 2^(attempt-1))].
 * `attempt` is the number of attempts already made (1 after the first failure).
 */
export function outboxBackoffMs(attempt: number, random: () => number = Math.random): number {
  const ceiling = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1))
  return Math.floor(random() * ceiling)
}
