import { describe, expect, it } from "vitest"
import { cn } from "../utils"

describe("cn", () => {
  it("keeps a type size and a text color side by side", () => {
    expect(cn("text-body text-primary-foreground")).toBe("text-body text-primary-foreground")
    expect(cn("text-caption", "text-danger")).toBe("text-caption text-danger")
  })

  it("lets a later type size replace an earlier one", () => {
    expect(cn("text-label", "text-body")).toBe("text-body")
    expect(cn("text-title-2 sm:text-title", "text-headline")).toBe("sm:text-title text-headline")
  })

  it("treats the design shadows as one group", () => {
    expect(cn("shadow-card", "shadow-panel")).toBe("shadow-panel")
  })
})
