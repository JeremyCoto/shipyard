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
