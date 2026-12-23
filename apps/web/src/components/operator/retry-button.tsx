"use client"

import { RotateCcw } from "lucide-react"
import { useActionState } from "react"
import { retryDead, type OperatorFormState } from "@/app/operator/actions"
import { Button } from "@/components/ui/button"

const IDLE: OperatorFormState = { status: "idle", message: "" }

export function RetryButton({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(retryDead, IDLE)
  return (
    <form action={action} className="flex items-center justify-end gap-2">
      <input type="hidden" name="id" value={id} />
      <span
        aria-live="polite"
        className={state.status === "error" ? "text-danger" : "text-text-muted"}
      >
        {state.message}
      </span>
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={pending}
        aria-label={`Retry ${label}`}
      >
        <RotateCcw aria-hidden strokeWidth={1.5} />
        Retry
      </Button>
    </form>
  )
}
