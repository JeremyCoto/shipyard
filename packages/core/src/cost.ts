import type { ModelPrice } from "./config"

/** Token counts reported for one agent run. */
export interface TokenUsage {
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens: number
  readonly cacheWriteTokens: number
}

const PER_MILLION = 1_000_000

/**
 * Estimates the USD cost of a run from token usage. Used only when the CLI does not
 * report a cost. Cache writes are priced at the 5-minute rate (the CLI default).
 */
export function estimateCostUsd(usage: TokenUsage, price: ModelPrice): number {
  const total =
    usage.inputTokens * price.input +
    usage.outputTokens * price.output +
    usage.cacheReadTokens * price.cache_read +
    usage.cacheWriteTokens * price.cache_write_5m
  // numeric(12,6) in the database: round to micro-dollars.
  return Math.round((total / PER_MILLION) * 1e6) / 1e6
}
