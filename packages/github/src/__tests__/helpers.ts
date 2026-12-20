import { generateKeyPairSync } from "node:crypto"
import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { createGitHubApp, type GitHubClient, type GitHubLog } from "../client"

export const API = "https://api.github.com"
export const REPO = { owner: "acme", repo: "playground" } as const
export const R = `${API}/repos/acme/playground`

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })
const PRIVATE_KEY = privateKey.export({ type: "pkcs1", format: "pem" }).toString()

const noop = (): undefined => undefined
const quietLog: GitHubLog = { debug: noop, info: noop, warn: noop, error: noop }

export const server = setupServer()

export const tokenRequests = { count: 0 }

/** Every installation token request succeeds; tests can count how many were made. */
export const tokenHandler = http.post(`${API}/app/installations/:id/access_tokens`, () => {
  tokenRequests.count += 1
  return HttpResponse.json(
    {
      token: "ghs_test",
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      permissions: {},
      repository_selection: "all",
    },
    { status: 201 },
  )
})

export function app(options: { timeoutMs?: number; retries?: number } = {}) {
  return createGitHubApp({
    appId: 1,
    privateKey: PRIVATE_KEY,
    log: quietLog,
    retryAfterBaseMs: 1,
    ...options,
  })
}

export async function client(
  options: { timeoutMs?: number; retries?: number } = {},
): Promise<GitHubClient> {
  return app(options).forInstallation(42)
}
