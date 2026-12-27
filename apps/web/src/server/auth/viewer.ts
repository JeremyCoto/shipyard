import "server-only"
import { z } from "zod"

/** The signed-in person, as GitHub identifies them. */
export interface Viewer {
  /** Supabase's user id: the key for per-account limits. */
  readonly userId: string
  /** GitHub's numeric account id, which survives renames: the key for authorization. */
  readonly githubId: number
  readonly login: string
  readonly avatarUrl: string | null
}

// Supabase Auth writes identity_data from GitHub's API on every sign-in; unlike user_metadata,
// the user cannot edit it, so it is safe to authorize on.
const githubIdentity = z.object({
  provider: z.literal("github"),
  identity_data: z.object({
    provider_id: z.string().regex(/^\d+$/),
    user_name: z.string().regex(/^[A-Za-z0-9-]{1,39}$/),
    avatar_url: z.url().optional(),
  }),
})

const authUser = z.object({
  id: z.uuid(),
  identities: z.array(z.unknown()).optional(),
})

/** The GitHub viewer behind a Supabase user, or null when the user has no GitHub identity. */
export function viewerFromUser(user: unknown): Viewer | null {
  const parsed = authUser.safeParse(user)
  if (!parsed.success) return null
  for (const raw of parsed.data.identities ?? []) {
    const identity = githubIdentity.safeParse(raw)
    if (!identity.success) continue
    const data = identity.data.identity_data
    return {
      userId: parsed.data.id,
      githubId: Number(data.provider_id),
      login: data.user_name,
      avatarUrl: data.avatar_url ?? null,
    }
  }
  return null
}
