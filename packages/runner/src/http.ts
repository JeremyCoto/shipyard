import type { RunnerEnv } from "./env"

export type Fetch = typeof fetch

const ATTEMPTS = 4
const BASE_DELAY_MS = 1000

export class RunnerHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = "RunnerHttpError"
  }
}

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

/** Retries network failures and 5xx/429 with backoff; a 4xx is the server's answer and final. */
async function withRetry(attempt: () => Promise<Response>, delayMs: number): Promise<Response> {
  for (let i = 1; ; i++) {
    try {
      const response = await attempt()
      if ((response.status < 500 && response.status !== 429) || i >= ATTEMPTS) return response
    } catch (error) {
      if (i >= ATTEMPTS) throw error
    }
    await sleep(delayMs * 2 ** (i - 1))
  }
}

/**
 * The run's GitHub OIDC token for the control plane's audience (ADR-006). Actions provides the
 * request URL and token only to jobs granted `id-token: write`.
 */
export async function requestOidcToken(
  env: RunnerEnv,
  fetcher: Fetch,
  delayMs = BASE_DELAY_MS,
): Promise<string> {
  const url = env.ACTIONS_ID_TOKEN_REQUEST_URL
  const bearer = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN
  if (!url || !bearer) {
    throw new Error("No OIDC token available: the job needs `permissions: id-token: write`.")
  }
  const target = new URL(url)
  target.searchParams.set("audience", env.SHIPYARD_OIDC_AUDIENCE)
  const response = await withRetry(
    () => fetcher(target, { headers: { authorization: `Bearer ${bearer}` } }),
    delayMs,
  )
  if (!response.ok) throw new Error(`OIDC token request failed with HTTP ${response.status}`)
  const body = (await response.json()) as { value?: unknown }
  if (typeof body.value !== "string") throw new Error("OIDC token response had no token")
  return body.value
}

export interface ControlPlane {
  get(path: string): Promise<unknown>
  post(path: string, body: unknown): Promise<unknown>
}

/** Calls the control plane with the run's token; errors carry the server's code and message. */
export function controlPlane(
  env: RunnerEnv,
  token: string,
  fetcher: Fetch,
  delayMs = BASE_DELAY_MS,
): ControlPlane {
  const send = async (method: "GET" | "POST", path: string, body?: unknown) => {
    const response = await withRetry(
      () =>
        fetcher(new URL(path, env.SHIPYARD_URL), {
          method,
          headers: {
            authorization: `Bearer ${token}`,
            ...(body === undefined ? {} : { "content-type": "application/json" }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      delayMs,
    )
    const payload = (await response.json().catch(() => null)) as {
      error?: { code?: string; message?: string }
    } | null
    if (!response.ok) {
      throw new RunnerHttpError(
        response.status,
        payload?.error?.code ?? "http_error",
        `${method} ${path}: ${payload?.error?.message ?? `HTTP ${response.status}`}`,
      )
    }
    return payload as unknown
  }
  return {
    get: (path) => send("GET", path),
    post: (path, body) => send("POST", path, body),
  }
}
