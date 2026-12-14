import { Compass } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { EmptyState } from "@/components/states/empty-state"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Not found" }

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col px-4 py-24 sm:px-6">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon={Compass}
        title="Nothing at this address"
        description="The job may have a different slug, or the link is out of date. The board lists every job."
        action={
          <Button asChild size="sm">
            <Link href="/board">Open the board</Link>
          </Button>
        }
      />
    </div>
  )
}
