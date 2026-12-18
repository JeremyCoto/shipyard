import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { cn } from "../utils"
import { ageLabel } from "../format"

describe("cn", () => {
  it("keeps a type size and a text color side by side", () => {
    expect(cn("text-body text-primary-foreground")).toBe("text-body text-primary-foreground")
    expect(cn("text-caption", "text-danger")).toBe("text-caption text-danger")
  })

  it("knows every type size defined in globals.css", () => {
    const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8")
    // A type size is a --text-* token with its own line height; --text-muted is a color.
    const sizes = [...css.matchAll(/^\s*--text-([a-z0-9-]+?)--line-height:/gm)].map(
      (m) => m[1] ?? "",
    )
    expect(sizes.length).toBeGreaterThan(0)
    for (const size of sizes) {
      // Kept beside a color: a size cn did not know would be dropped as a second color.
      expect(cn(`text-${size}`, "text-danger")).toBe(`text-${size} text-danger`)
    }
  })

  it("lets a later type size replace an earlier one", () => {
    expect(cn("text-label", "text-body")).toBe("text-body")
    expect(cn("text-title-2 sm:text-title", "text-headline")).toBe("sm:text-title text-headline")
  })

  it("treats the design shadows as one group", () => {
    expect(cn("shadow-card", "shadow-panel")).toBe("shadow-panel")
  })
})

describe("ageLabel", () => {
  it("names a job's age by what it is doing", () => {
    expect(ageLabel("build", false)).toBe("Running for")
    expect(ageLabel("queued", false)).toBe("Waiting for")
    expect(ageLabel("needs_human", false)).toBe("Open for")
    expect(ageLabel("needs_info", false)).toBe("Open for")
    expect(ageLabel("merged", true)).toBe("Took")
  })
})
