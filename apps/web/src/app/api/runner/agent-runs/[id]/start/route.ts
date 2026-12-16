import { startEndpoint } from "@/server/control-plane/runner-endpoints"
import { guarded } from "@/server/control-plane/route-guard"
import { runnerDeps } from "@/server/control-plane/runtime"

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/runner/agent-runs/[id]/start">,
) {
  const { id } = await ctx.params
  return guarded(request, "runner/start", (requestId) =>
    startEndpoint(request, id, runnerDeps(), requestId),
  )
}
