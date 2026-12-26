"use server"

import type { Route } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { safeReturnPath } from "@/server/auth/return-path"
import { serverSupabase } from "@/server/auth/supabase"
import { env } from "@/server/env"
import { logger } from "@/server/logger"
import { allowRequest } from "@/server/rate-limit"

/** Starts GitHub sign-in. GitHub only shares the public profile and email (Supabase's default). */
export async function signInWithGitHub(formData: FormData): Promise<never> {
  const next = safeReturnPath(formData.get("next"))
  if (!(await allowRequest("signIn", await headers()))) redirect(`${next}?auth=busy` as Route)
  const supabase = await serverSupabase()
  if (!supabase) redirect(`${next}?auth=unavailable` as Route)
  const callback = new URL("/auth/callback", env.NEXT_PUBLIC_SITE_URL)
  callback.searchParams.set("next", next)
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: callback.toString() },
  })
  if (error || !data.url) {
    logger.warn({ err: error?.message }, "could not start GitHub sign-in")
    redirect(`${next}?auth=failed` as Route)
  }
  // Only ever Supabase's own authorize endpoint, which forwards to GitHub.
  const target = new URL(data.url)
  if (target.origin !== new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin) {
    logger.warn({ host: target.host }, "sign-in URL was not on the Supabase project")
    redirect(`${next}?auth=failed` as Route)
  }
  redirect(target.toString() as Route)
}

export async function signOut(formData: FormData): Promise<never> {
  const next = safeReturnPath(formData.get("next"))
  const supabase = await serverSupabase()
  await supabase?.auth.signOut()
  redirect(next)
}
