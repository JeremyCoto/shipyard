"use client"

import { toast } from "sonner"
import { ErrorState } from "@/components/states/error-state"
import { Button } from "@/components/ui/button"

export function ErrorExample() {
  return (
    <ErrorState
      message="The board could not reach the database. Your filters are kept."
      onRetry={() => toast("Retrying…")}
    />
  )
}

export function ToastExample() {
  return (
    <Button
      variant="outline"
      onClick={() =>
        toast.success("#904 moved to Review", { description: "Gate passed in round 2" })
      }
    >
      Show a realtime toast
    </Button>
  )
}
