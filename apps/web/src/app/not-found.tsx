import { Compass } from "lucide-react"
import type { Metadata } from "next"
import { EmptyState } from "@/components/states/empty-state"
import { Button } from "@/components/ui/button"
import { IntentLink } from "@/components/layout/intent-link"

export const metadata: Metadata = { title: "Not found" }

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={Compass}
        title="Nothing at this address"
        description="The link may be out of date. The board lists every job the factory has seen."
        action={
          <Button asChild>
            <IntentLink href="/board">Open the board</IntentLink>
          </Button>
        }
      />
    </div>
  )
}
