"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { TRY_TEMPLATE_IDS } from "@/lib/try/templates"
import { getViewer } from "@/server/auth/session"
import { ControlPlaneUnavailable, tryDeps } from "@/server/control-plane/runtime"
import { logger } from "@/server/logger"
import { requestTry, type TryRefusal } from "@/server/try/service"

export interface TryFormState {
  readonly error: TryRefusal | "signed_out" | "unavailable" | null
  readonly retryAt?: string
}

const input = z.object({ template: z.enum(TRY_TEMPLATE_IDS) })

/** Opens the chosen curated request for the signed-in visitor, then shows it on /try. */
export async function submitTry(_prev: TryFormState, formData: FormData): Promise<TryFormState> {
  const viewer = await getViewer()
  if (!viewer) return { error: "signed_out" }
  const parsed = input.safeParse({ template: formData.get("template") })
  if (!parsed.success) return { error: "unknown_template" }

  let deps
  try {
    deps = await tryDeps()
  } catch (error) {
    if (error instanceof ControlPlaneUnavailable) return { error: "unavailable" }
    throw error
  }
  const result = await requestTry(deps, viewer, parsed.data.template)
  if (!result.ok)
    return { error: result.code, ...(result.retryAt ? { retryAt: result.retryAt } : {}) }
  logger.info({ login: viewer.login, issue: result.issueNumber }, "try request opened")
  redirect("/try")
}
