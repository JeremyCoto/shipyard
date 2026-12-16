/** Every comment the factory writes carries this hidden marker. */
export const COMMENT_MARKER = "<!-- shipyard -->"

/** A second marker names the comment's purpose, so each purpose is edited, never duplicated. */
export function commentKeyMarker(key: string): string {
  if (!/^[a-z0-9:_-]+$/.test(key)) throw new Error(`Invalid comment key: ${key}`)
  return `<!-- shipyard:${key} -->`
}

export function withMarkers(key: string, body: string): string {
  return `${COMMENT_MARKER}\n${commentKeyMarker(key)}\n${body.trim()}\n`
}

export function hasKey(body: string | null | undefined, key: string): boolean {
  return Boolean(body?.includes(COMMENT_MARKER) && body.includes(commentKeyMarker(key)))
}
