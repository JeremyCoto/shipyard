/** Matches a repo-relative path against a protected-path pattern (`*` within a segment, `**` across). */
export function matchesGlob(path: string, pattern: string): boolean {
  let source = ""
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern.charAt(i)
    if (char === "*" && pattern.charAt(i + 1) === "*") {
      const slash = pattern.charAt(i + 2) === "/"
      source += slash ? "(?:.*/)?" : ".*"
      i += slash ? 2 : 1
    } else if (char === "*") source += "[^/]*"
    else if (char === "?") source += "[^/]"
    else source += char.replace(/[.+^${}()|[\]\\]/g, "\\$&")
  }
  return new RegExp(`^${source}$`).test(path)
}

export function protectedChanges(
  changed: readonly string[],
  patterns: readonly string[],
): string[] {
  return changed.filter((path) => patterns.some((pattern) => matchesGlob(path, pattern)))
}
