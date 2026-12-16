import { guarded } from "@/server/control-plane/route-guard"
import { webhookDeps } from "@/server/control-plane/runtime"
import { receiveWebhook } from "@/server/control-plane/webhook-endpoint"

export async function POST(request: Request) {
  return guarded(request, "webhooks/github", (requestId) =>
    receiveWebhook(request, webhookDeps(), requestId),
  )
}
