import "server-only"
import { defaultConfig, parseFactoryConfig, type FactoryConfig } from "@shipyard/core"
import { isNotFound, type GitHubClient, type RepoRef } from "@shipyard/github"

const TTL_MS = 5 * 60_000
const cache = new Map<string, { config: FactoryConfig; expires: number }>()

/** The config file is invalid; the factory refuses to guess what was meant. */
class FactoryConfigError extends Error {
  override name = "FactoryConfigError"
}

/**
 * Reads `factory/config.json` from the target repo's base branch, never from a job branch, so a
 * change cannot loosen the rules it is judged by. No file means the defaults. Cached briefly.
 */
export async function loadFactoryConfig(
  gh: GitHubClient,
  repo: RepoRef,
  baseBranch: string,
  now: number = Date.now(),
): Promise<FactoryConfig> {
  const key = `${repo.owner}/${repo.repo}@${baseBranch}`
  const hit = cache.get(key)
  if (hit && hit.expires > now) return hit.config

  let config: FactoryConfig
  try {
    const { data } = await gh.rest.repos.getContent({
      ...repo,
      path: "factory/config.json",
      ref: baseBranch,
    })
    if (Array.isArray(data) || data.type !== "file" || !("content" in data)) {
      throw new FactoryConfigError("factory/config.json is not a file")
    }
    let json: unknown
    try {
      json = JSON.parse(Buffer.from(data.content, "base64").toString("utf8"))
    } catch {
      throw new FactoryConfigError("factory/config.json is not valid JSON")
    }
    const parsed = parseFactoryConfig(json)
    if (!parsed.ok) throw new FactoryConfigError(parsed.error.message)
    config = parsed.value
  } catch (error) {
    if (!isNotFound(error)) throw error
    config = defaultConfig
  }
  cache.set(key, { config, expires: now + TTL_MS })
  return config
}

/** Test hook: forget cached configs. */
export function clearConfigCache(): void {
  cache.clear()
}
