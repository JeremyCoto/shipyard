"use client"

import { Check, Copy, Link2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Hint } from "@/components/ui/hint"

const RESET_MS = 1500

interface CopyButtonProps {
  /** What it copies: the job id, or the page link. */
  what: "id" | "link"
  value?: string
  label: string
}

/** Copies the job id or this page's link, and says so in place instead of in a toast. */
export function CopyButton({ what, value, label }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )

  const copy = async () => {
    const text = what === "link" ? window.location.href.split("?")[0] : value
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        setCopied(false)
      }, RESET_MS)
    } catch {
      setCopied(false)
    }
  }

  const Icon = copied ? Check : what === "link" ? Link2 : Copy
  return (
    <Hint label={copied ? "Copied" : label}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        onClick={() => {
          void copy()
        }}
      >
        <Icon aria-hidden />
        <span aria-live="polite" className="sr-only">
          {copied ? "Copied" : ""}
        </span>
      </Button>
    </Hint>
  )
}
