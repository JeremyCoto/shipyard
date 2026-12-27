import "server-only"
import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"

/** Every API error has this shape (section 10); stack traces never leave the server. */
export interface ApiError {
  error: { code: string; message: string; requestId: string }
}

const NO_STORE = { "Cache-Control": "no-store" }

/** Vercel's request id when there is one, so a log line matches the platform's own. */
export function requestIdOf(request: Request): string {
  return request.headers.get("x-vercel-id") ?? randomUUID()
}

export function apiError(
  status: number,
  code: string,
  message: string,
  requestId: string,
): NextResponse<ApiError> {
  return NextResponse.json(
    { error: { code, message, requestId } },
    { status, headers: { ...NO_STORE, "X-Request-Id": requestId } },
  )
}

export function apiOk<T>(body: T, requestId: string, status = 200): NextResponse<T> {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, "X-Request-Id": requestId } })
}

/** Reads a JSON body with a size cap; null when it is too large or not JSON. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0")
  if (declared > maxBytes) return null
  const text = await request.text()
  if (Buffer.byteLength(text) > maxBytes) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}
