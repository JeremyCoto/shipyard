import { guarded } from "@/server/control-plane/route-guard"
import { sweepDeps } from "@/server/control-plane/runtime"
import { sweepEndpoint } from "@/server/control-plane/sweep-endpoint"
import { logger } from "@/server/logger"

export async function POST(request: Request) {
  return guarded(request, "internal/sweep", (requestId) =>
    sweepEndpoint(
      request,
      { ...sweepDeps(), log: logger.child({ component: "sweep" }) },
      requestId,
    ),
  )
}
