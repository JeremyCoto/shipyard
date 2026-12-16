import { RequestError } from "@octokit/request-error"

/** The HTTP status of a failed GitHub call, or undefined for anything else (network, timeout). */
export function githubStatus(error: unknown): number | undefined {
  return error instanceof RequestError ? error.status : undefined
}

export function isNotFound(error: unknown): boolean {
  return githubStatus(error) === 404
}
