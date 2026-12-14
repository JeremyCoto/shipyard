import { describe, expect, it } from "vitest"
import { isModShortcut, isRichTextTarget, type ShortcutEvent } from "../keyboard"

const press = (overrides: Partial<ShortcutEvent>): ShortcutEvent => ({
  key: "b",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...overrides,
})

describe("isModShortcut", () => {
  it("matches Cmd or Ctrl with the key, in any case", () => {
    expect(isModShortcut(press({ metaKey: true }), "b")).toBe(true)
    expect(isModShortcut(press({ ctrlKey: true, key: "B" }), "b")).toBe(true)
  })

  it("ignores the bare key, other keys and extra modifiers", () => {
    expect(isModShortcut(press({}), "b")).toBe(false)
    expect(isModShortcut(press({ metaKey: true, key: "k" }), "b")).toBe(false)
    expect(isModShortcut(press({ metaKey: true, shiftKey: true }), "b")).toBe(false)
    expect(isModShortcut(press({ ctrlKey: true, altKey: true }), "b")).toBe(false)
  })
})

describe("isRichTextTarget", () => {
  it("is true only for editable content", () => {
    const target = (isContentEditable: boolean) => ({ isContentEditable }) as unknown as EventTarget
    expect(isRichTextTarget(target(true))).toBe(true)
    expect(isRichTextTarget(target(false))).toBe(false)
    expect(isRichTextTarget({} as EventTarget)).toBe(false)
    expect(isRichTextTarget(null)).toBe(false)
  })
})
