"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { operatorDeps } from "@/server/control-plane/runtime"
import { logger } from "@/server/logger"
import { operatorAccess } from "@/server/operator/access"
import { applySettings, retryDeadEffect, settingsPatchSchema } from "@/server/operator/service"

export interface OperatorFormState {
  readonly status: "idle" | "saved" | "error"
  readonly message: string
}

const DENIED: OperatorFormState = { status: "error", message: "Only the operator can do this." }
const INVALID: OperatorFormState = { status: "error", message: "That value is out of range." }

/** Changes one factory setting. Re-checks the operator on every call: actions are public URLs. */
export async function updateSetting(
  _prev: OperatorFormState,
  formData: FormData,
): Promise<OperatorFormState> {
  const access = await operatorAccess()
  if (access.kind !== "operator") return DENIED
  const patch = settingsPatchSchema.safeParse({
    field: formData.get("field"),
    value: formData.get("value"),
  })
  if (!patch.success) return INVALID
  try {
    const { admitted } = await applySettings(operatorDeps(), patch.data, access.viewer.login)
    logger.info(
      { login: access.viewer.login, ...patch.data, admitted },
      "operator changed a setting",
    )
    revalidatePath("/operator")
    return {
      status: "saved",
      message: admitted > 0 ? `Saved. ${String(admitted)} queued job(s) started.` : "Saved.",
    }
  } catch (error) {
    logger.error(
      { err: error instanceof Error ? error.message : String(error) },
      "setting not saved",
    )
    return { status: "error", message: "Could not save. Try again." }
  }
}

const deadInput = z.object({ id: z.uuid() })

/** Sends a dead outbox effect back to the queue. */
export async function retryDead(
  _prev: OperatorFormState,
  formData: FormData,
): Promise<OperatorFormState> {
  const access = await operatorAccess()
  if (access.kind !== "operator") return DENIED
  const parsed = deadInput.safeParse({ id: formData.get("id") })
  if (!parsed.success) return INVALID
  try {
    await retryDeadEffect(operatorDeps(), parsed.data.id)
    logger.info(
      { login: access.viewer.login, outbox: parsed.data.id },
      "operator retried an effect",
    )
    revalidatePath("/operator")
    return { status: "saved", message: "Queued again." }
  } catch (error) {
    logger.error({ err: error instanceof Error ? error.message : String(error) }, "retry failed")
    return { status: "error", message: "It is no longer dead, or could not be retried." }
  }
}
