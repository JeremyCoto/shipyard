/** The parts of a keyboard event a shortcut matcher needs. */
export interface ShortcutEvent {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
}

/** True for ⌘+key on macOS or Ctrl+key elsewhere, with no other modifier held. */
export function isModShortcut(event: ShortcutEvent, key: string): boolean {
  return (
    event.key.toLowerCase() === key &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey
  )
}

/** Rich text fields own editing shortcuts like ⌘B, so global shortcuts leave them alone. */
export function isRichTextTarget(target: EventTarget | null): boolean {
  return (
    target !== null &&
    "isContentEditable" in target &&
    (target as { isContentEditable: unknown }).isContentEditable === true
  )
}

const FIELD_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA"])

/** Anywhere that types text: a single-letter shortcut there would eat the keystroke. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (isRichTextTarget(target)) return true
  return target !== null && "tagName" in target && FIELD_TAGS.has(String(target.tagName))
}

/**
 * Whether a single-key page shortcut (j, k, /, Space…) may act: no modifier held, nobody typing
 * and no dialog open on top of the page.
 */
export function canUsePageShortcut(event: ShortcutEvent & { target: EventTarget | null }): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  if (isTypingTarget(event.target)) return false
  return typeof document === "undefined" || document.querySelector('[role="dialog"]') === null
}
