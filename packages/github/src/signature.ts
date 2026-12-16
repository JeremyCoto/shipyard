import { createHmac, timingSafeEqual } from "node:crypto"

const PREFIX = "sha256="

/**
 * Checks GitHub's `X-Hub-Signature-256` header against the raw request body. The comparison
 * runs in constant time, and any malformed header is simply a mismatch.
 */
export function verifyWebhookSignature(
  secret: string,
  rawBody: string | Uint8Array,
  header: string | null | undefined,
): boolean {
  if (!secret || !header?.startsWith(PREFIX)) return false
  const received = Buffer.from(header.slice(PREFIX.length), "hex")
  const expected = createHmac("sha256", secret).update(rawBody).digest()
  // A short or non-hex header decodes to fewer bytes; timingSafeEqual needs equal lengths.
  return received.length === expected.length && timingSafeEqual(received, expected)
}

/** Signs a body the way GitHub does. Used by tests and local tooling. */
export function signWebhookBody(secret: string, rawBody: string | Uint8Array): string {
  return PREFIX + createHmac("sha256", secret).update(rawBody).digest("hex")
}
