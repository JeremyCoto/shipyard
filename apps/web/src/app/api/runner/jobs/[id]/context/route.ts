import { contextEndpoint } from "@/server/control-plane/runner-endpoints"
import { guarded } from "@/server/control-plane/route-guard"
import { runnerDeps } from "@/server/control-plane/runtime"

export async function GET(request: Request, ctx: RouteContext<"/api/runner/jobs/[id]/context">) {
  const { id } = await ctx.params
  return guarded(request, "runner/context", (requestId) =>
    contextEndpoint(request, id, runnerDeps(), requestId),
  )
}
