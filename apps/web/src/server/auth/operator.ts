import "server-only"
import type { Viewer } from "./viewer"

/** Resolves the operator's login to GitHub's numeric account id (null: no such account). */
export type OperatorLookup = (login: string) => Promise<number | null>

const TTL_MS = 60 * 60 * 1000
let cache: { login: string; id: number | null; at: number } | undefined

/**
 * Whether the viewer is the operator named by OPERATOR_GITHUB_LOGIN. The comparison is by
 * numeric account id, so taking over a released login is not enough. Fails closed: no operator
 * configured, or GitHub unreachable, means nobody is.
 */
export async function isOperator(
  viewer: Viewer | null,
  operatorLogin: string | undefined,
  lookup: OperatorLookup,
  now: number = Date.now(),
): Promise<boolean> {
  if (!viewer || !operatorLogin) return false
  // A different login cannot be the operator; skip the lookup.
  if (viewer.login.toLowerCase() !== operatorLogin.toLowerCase()) return false
  try {
    if (cache?.login !== operatorLogin || now - cache.at > TTL_MS) {
      cache = { login: operatorLogin, id: await lookup(operatorLogin), at: now }
    }
  } catch {
    return false
  }
  return cache.id !== null && cache.id === viewer.githubId
}

/** Test seam: forgets the cached operator id. */
export function clearOperatorCache(): void {
  cache = undefined
}
