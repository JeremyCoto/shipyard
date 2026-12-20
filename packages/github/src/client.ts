import { App } from "@octokit/app"
import { retry } from "@octokit/plugin-retry"
import { throttling } from "@octokit/plugin-throttling"
import { Octokit } from "@octokit/rest"

/** Structured log sink; the control plane passes its pino logger through this shape. */
export interface GitHubLog {
  debug: (message: string, meta?: object) => void
  info: (message: string, meta?: object) => void
  warn: (message: string, meta?: object) => void
  error: (message: string, meta?: object) => void
}

export interface GitHubAppOptions {
  appId: number | string
  privateKey: string
  log: GitHubLog
  /** Per-request timeout. GitHub answers in well under a second; a hung call must not hold a job. */
  timeoutMs?: number
  /** Overrides the API base URL (GitHub Enterprise, or a mock server in tests). */
  baseUrl?: string
  /** Retries a rate-limited request at most this many times before giving up. */
  maxRateLimitRetries?: number
  /** Retries a request that failed with a transient 5xx or a timeout. */
  retries?: number
  /** One "retry-after" second, in milliseconds. Tests shrink it; production keeps 1000. */
  retryAfterBaseMs?: number
  /**
   * Spaces writes one second apart and honours rate limits, as GitHub asks of integrations.
   * Only tests against a local fake turn it off.
   */
  throttle?: boolean
}

const DEFAULT_TIMEOUT_MS = 10_000
const DEFAULT_RATE_LIMIT_RETRIES = 2
const DEFAULT_RETRIES = 2

// The plugin's defaults, plus 405 (not mergeable) and 409 (head moved): both are answers, and
// repeating the request cannot change them.
const DO_NOT_RETRY = [400, 401, 403, 404, 405, 409, 410, 422, 451]

const PluggedOctokit = Octokit.plugin(retry, throttling)

/** An Octokit with REST methods, retries and rate-limit handling. */
export type GitHubClient = InstanceType<typeof PluggedOctokit>

function fetchWithTimeout(timeoutMs: number): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs)
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
    return fetch(input, { ...init, signal })
  }
}

function clientClass(options: GitHubAppOptions) {
  const { log } = options
  const maxRetries = options.maxRateLimitRetries ?? DEFAULT_RATE_LIMIT_RETRIES
  return PluggedOctokit.defaults({
    ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}),
    request: { fetch: fetchWithTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS) },
    log,
    // `retry.retries`, not `request.retries`: the latter retries every failure and ignores
    // doNotRetry, as the plugin's README warns.
    retry: {
      retries: options.retries ?? DEFAULT_RETRIES,
      doNotRetry: DO_NOT_RETRY,
      retryAfterBaseValue: options.retryAfterBaseMs ?? 1000,
    },
    throttle: {
      enabled: options.throttle ?? true,
      retryAfterBaseValue: options.retryAfterBaseMs ?? 1000,
      // Both hooks honour GitHub's retry-after; returning true schedules the retry.
      onRateLimit: (
        retryAfter: number,
        request: { method: string; url: string },
        _o: unknown,
        count: number,
      ) => {
        log.warn("github rate limit", {
          retryAfter,
          method: request.method,
          url: request.url,
          count,
        })
        return count < maxRetries
      },
      onSecondaryRateLimit: (
        retryAfter: number,
        request: { method: string; url: string },
        _o: unknown,
        count: number,
      ) => {
        log.warn("github secondary rate limit", {
          retryAfter,
          method: request.method,
          url: request.url,
          count,
        })
        return count < maxRetries
      },
    },
  })
}

/** The GitHub App identity: hands out clients that act as one installation. */
/** A short-lived installation token that can only write one repository's contents. */
export interface PushToken {
  readonly token: string
  readonly expiresAt: string
}

export interface GitHubApp {
  /** A client authenticated as the installation; its token is cached until shortly before expiry. */
  forInstallation(installationId: number): Promise<GitHubClient>
  /**
   * Mints a fresh installation token limited to `contents: write` on one repository. GitHub runs
   * workflows for pushes made with it, unlike pushes made with a workflow's own GITHUB_TOKEN.
   */
  pushToken(installationId: number, repositoryId: number): Promise<PushToken>
}

export function createGitHubApp(options: GitHubAppOptions): GitHubApp {
  const app = new App({
    appId: options.appId,
    // Vercel and .env files often store the PEM with literal "\n" sequences.
    privateKey: options.privateKey.replace(/\\n/g, "\n"),
    Octokit: clientClass(options),
    log: options.log,
  })
  return {
    forInstallation: (installationId) => app.getInstallationOctokit(installationId),
    pushToken: async (installationId, repositoryId) => {
      const { data } = await app.octokit.request(
        "POST /app/installations/{installation_id}/access_tokens",
        {
          installation_id: installationId,
          repository_ids: [repositoryId],
          permissions: { contents: "write" },
        },
      )
      return { token: data.token, expiresAt: data.expires_at }
    },
  }
}
