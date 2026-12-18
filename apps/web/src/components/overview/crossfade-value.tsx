"use client"

import { AnimatePresence, motion, useReducedMotion } from "motion/react"

/**
 * A number that swaps by crossfade when it changes (150 ms), never by counting. The first paint
 * is not animated: the value is simply there.
 */
export function CrossfadeValue({ value }: { value: string }) {
  const reduce = useReducedMotion()
  return (
    <span className="inline-grid">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          className="[grid-area:1/1]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce === true ? 0 : 0.15, ease: "easeOut" }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
