import "server-only"
import type { NextResponse } from "next/server"
import { logger } from "../logger"
import { apiError, requestIdOf } from "./api"
import { ControlPlaneUnavailable } from "./runtime"

/**
 * Wraps a control-plane route: a request id on every answer, 503 when this deployment does not
 * act or is not set up yet, and a typed 500 (never a stack trace) for anything unexpected.
 */
export async function guarded(
  request: Request,
  name: string,
  handler: (requestId: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const requestId = requestIdOf(request)
  try {
    return await handler(requestId)
  } catch (error) {
    if (error instanceof ControlPlaneUnavailable) {
      return apiError(503, error.code, error.message, requestId)
    }
    logger.error(
      { requestId, route: name, err: error instanceof Error ? error.message : String(error) },
      "route failed",
    )
    return apiError(500, "internal_error", "Something went wrong on our side", requestId)
  }
}
