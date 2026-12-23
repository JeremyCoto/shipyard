import "server-only"
import { logger } from "../logger"
import { serverSupabase } from "./supabase"
import { viewerFromUser, type Viewer } from "./viewer"

/**
 * The signed-in viewer, checked with the Auth server (getUser), never read from the cookie alone.
 * Every page and server action that acts for a person calls this itself; the proxy only refreshes.
 */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await serverSupabase()
  if (!supabase) return null
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    // A missing session is the normal signed-out case; anything else is worth a line.
    if (error.name !== "AuthSessionMissingError")
      logger.warn({ err: error.message }, "auth check failed")
    return null
  }
  return viewerFromUser(data.user)
}
