"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

const EVERY_MS = 3000
const GIVE_UP_MS = 2 * 60 * 1000

/** Refreshes the page until the webhook has created the job, then stops. Renders nothing. */
export function RequestPoller() {
  const router = useRouter()
  useEffect(() => {
    const started = Date.now()
    const timer = window.setInterval(() => {
      if (Date.now() - started > GIVE_UP_MS) {
        window.clearInterval(timer)
        return
      }
      router.refresh()
    }, EVERY_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [router])
  return null
}
