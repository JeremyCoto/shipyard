import "server-only"
import { deliveriesRepo, type Database } from "@shipyard/db"
import { verifyWebhookSignature } from "@shipyard/github"
import type { NextResponse } from "next/server"
import { apiError, apiOk, type ApiError } from "./api"

// GitHub caps webhook payloads at 25 MB.
const MAX_BODY_BYTES = 25 * 1024 * 1024
/** Signed deliveries per minute before the endpoint pushes back; GitHub never sends this many here. */
export const WEBHOOK_RATE_PER_MINUTE = 600

export interface WebhookEndpointDeps {
  readonly db: Database
  readonly secret: string
  readonly handle: (
    event: string,
    payload: unknown,
    deliveryId: string,
  ) => Promise<"processed" | "ignored">
  /** Runs work after the response is sent (Next's `after`), so GitHub gets its answer fast. */
  readonly afterResponse: (task: () => Promise<void>) => void
  readonly drainOutbox: () => Promise<void>
  readonly log: {
    info(o: object, m: string): void
    warn(o: object, m: string): void
    error(o: object, m: string): void
  }
}

type Reply = NextResponse<ApiError> | NextResponse<{ status: string }>

/**
 * POST /api/webhooks/github (ADR-005): signature over the raw body first, then idempotency by
 * delivery id, then the handler. A redelivery returns 200 and changes nothing.
 */
export async function receiveWebhook(
  request: Request,
  deps: WebhookEndpointDeps,
  requestId: string,
): Promise<Reply> {
  const declared = Number(request.headers.get("content-length") ?? "0")
  if (declared > MAX_BODY_BYTES)
    return apiError(413, "payload_too_large", "Payload too large", requestId)
  const raw = await request.text()
  if (!verifyWebhookSignature(deps.secret, raw, request.headers.get("x-hub-signature-256"))) {
    deps.log.warn({ requestId }, "webhook signature rejected")
    return apiError(401, "invalid_signature", "Signature does not match", requestId)
  }

  const event = request.headers.get("x-github-event") ?? ""
  const deliveryId = request.headers.get("x-github-delivery") ?? ""
  if (!event || !/^[0-9a-f-]{8,64}$/i.test(deliveryId)) {
    return apiError(
      400,
      "missing_headers",
      "X-GitHub-Event and X-GitHub-Delivery are required",
      requestId,
    )
  }
  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return apiError(400, "invalid_json", "Body is not JSON", requestId)
  }

  if (
    (await deliveriesRepo.countSince(deps.db, new Date(Date.now() - 60_000))) >=
    WEBHOOK_RATE_PER_MINUTE
  ) {
    deps.log.warn({ requestId, event, deliveryId }, "webhook rate limit reached")
    return apiError(429, "rate_limited", "Too many deliveries; redeliver later", requestId)
  }

  const action = (payload as { action?: unknown }).action
  const isNew = await deliveriesRepo.recordIfNew(deps.db, {
    deliveryId,
    event,
    action: typeof action === "string" ? action : null,
  })
  // A redelivery of a failed delivery runs again; any other repeat changes nothing.
  if (!isNew && !(await deliveriesRepo.reclaimFailed(deps.db, deliveryId))) {
    return apiOk({ status: "duplicate" }, requestId)
  }

  try {
    const outcome = await deps.handle(event, payload, deliveryId)
    await deliveriesRepo.markProcessed(deps.db, deliveryId, outcome)
    deps.log.info({ requestId, event, action, deliveryId, outcome }, "webhook handled")
    deps.afterResponse(deps.drainOutbox)
    return apiOk({ status: outcome }, requestId, outcome === "ignored" ? 202 : 200)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await deliveriesRepo.markProcessed(deps.db, deliveryId, "failed", message)
    deps.log.error({ requestId, event, deliveryId, err: message }, "webhook handler failed")
    return apiError(
      500,
      "handler_failed",
      "The delivery was recorded but could not be processed",
      requestId,
    )
  }
}
