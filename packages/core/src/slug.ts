const MAX_WORDS = 4
const MAX_LENGTH = 48

/**
 * Builds a job slug such as `012-dark-mode-toggle` from the issue number and title.
 * Stable for the same input; safe for URLs and git branch names.
 */
export function jobSlug(issueNumber: number, title: string): string {
  const words = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w.length > 0)
    .slice(0, MAX_WORDS)
  const prefix = String(issueNumber).padStart(3, "0")
  let slug = prefix
  for (const word of words) {
    const next = `${slug}-${word}`
    // Cut at a word boundary; only a single overlong word is truncated.
    if (next.length > MAX_LENGTH) {
      if (slug === prefix) slug = next.slice(0, MAX_LENGTH)
      break
    }
    slug = next
  }
  return slug
}

/** The branch a job's builder pushes to. */
export function jobBranch(slug: string): string {
  return `factory/${slug}`
}
