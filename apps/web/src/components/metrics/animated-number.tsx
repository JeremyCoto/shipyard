"use client"

import { animate, useReducedMotion } from "motion/react"
import { useEffect, useRef } from "react"
import { METRIC_FORMATTERS, type MetricFormat } from "@/lib/metric-format"

interface AnimatedNumberProps {
  value: number
  format: MetricFormat
}

/** Tweens to new values; renders the final value on the server and with reduced motion. */
export function AnimatedNumber({ value, format: formatName }: AnimatedNumberProps) {
  const format = METRIC_FORMATTERS[formatName]
  const ref = useRef<HTMLSpanElement>(null)
  const previous = useRef(value)
  const reduce = useReducedMotion()

  useEffect(() => {
    const node = ref.current
    const from = previous.current
    previous.current = value
    if (!node || reduce || from === value) {
      if (node) node.textContent = format(value)
      return
    }
    const controls = animate(from, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        node.textContent = format(latest)
      },
    })
    return () => {
      controls.stop()
    }
  }, [value, format, reduce])

  return (
    <span ref={ref} className="tabular-nums">
      {format(value)}
    </span>
  )
}
