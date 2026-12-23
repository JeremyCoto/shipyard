import "server-only"
import { isOperator } from "../auth/operator"
import { getViewer } from "../auth/session"
import type { Viewer } from "../auth/viewer"
import { ControlPlaneUnavailable, operatorLookup } from "../control-plane/runtime"
import { env } from "../env"

export type OperatorAccess =
  | { kind: "signed_out" }
  /** Signed in, but not the operator: sees nothing of the factory's controls. */
  | { kind: "denied"; viewer: Viewer }
  /** This deployment does not act (local or preview, ADR-013), so there is nothing to operate. */
  | { kind: "unavailable"; viewer: Viewer }
  | { kind: "operator"; viewer: Viewer }

/** Who is asking for /operator. The page and every one of its actions call this themselves. */
export async function operatorAccess(): Promise<OperatorAccess> {
  const viewer = await getViewer()
  if (!viewer) return { kind: "signed_out" }
  let lookup
  try {
    lookup = operatorLookup()
  } catch (error) {
    if (error instanceof ControlPlaneUnavailable) return { kind: "unavailable", viewer }
    throw error
  }
  const allowed = await isOperator(viewer, env.OPERATOR_GITHUB_LOGIN, lookup)
  return allowed ? { kind: "operator", viewer } : { kind: "denied", viewer }
}
