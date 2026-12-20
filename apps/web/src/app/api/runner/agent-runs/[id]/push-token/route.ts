import { pushTokenEndpoint } from "@/server/control-plane/runner-endpoints"
import { guarded } from "@/server/control-plane/route-guard"
import { runnerDeps } from "@/server/control-plane/runtime"

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/runner/agent-runs/[id]/push-token">,
) {
  const { id } = await ctx.params
  return guarded(request, "runner/push-token", (requestId) =>
    pushTokenEndpoint(request, id, runnerDeps(), requestId),
  )
}
