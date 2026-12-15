"use client"

import { Compass } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTour } from "./tour"

/** Starts the guided tour; the tour never opens by itself. */
export function TourButton() {
  const { start, active } = useTour()
  return (
    <Button variant="ghost" onClick={start} disabled={active} aria-haspopup="dialog">
      <Compass aria-hidden />
      Take the tour
      <span className="text-text-muted">· 1 min</span>
    </Button>
  )
}
