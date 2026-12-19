import { describe, expect, it } from "vitest"
import {
  canUsePageShortcut,
  isModShortcut,
  isRichTextTarget,
  isTypingTarget,
  type ShortcutEvent,
} from "../keyboard"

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

describe("isTypingTarget", () => {
  it("is true for fields and rich text, false for anything else", () => {
    expect(isTypingTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true)
    expect(isTypingTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true)
    expect(isTypingTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true)
    expect(isTypingTarget({ isContentEditable: true } as unknown as EventTarget)).toBe(true)
    expect(isTypingTarget({ tagName: "A" } as unknown as EventTarget)).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})

describe("canUsePageShortcut", () => {
  const on = (target: unknown, overrides: Partial<ShortcutEvent> = {}) => ({
    ...press({ key: "j", ...overrides }),
    target: target as EventTarget | null,
  })

  it("lets a bare key act on the page", () => {
    expect(canUsePageShortcut(on({ tagName: "BODY" }))).toBe(true)
  })

  it("stays out of fields and away from modifier shortcuts", () => {
    expect(canUsePageShortcut(on({ tagName: "INPUT" }))).toBe(false)
    expect(canUsePageShortcut(on({ tagName: "BODY" }, { metaKey: true }))).toBe(false)
    expect(canUsePageShortcut(on({ tagName: "BODY" }, { ctrlKey: true }))).toBe(false)
    expect(canUsePageShortcut(on({ tagName: "BODY" }, { altKey: true }))).toBe(false)
  })
})
