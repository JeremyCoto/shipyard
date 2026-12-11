import { Linter, RuleTester } from "eslint"
import { describe, expect, it } from "vitest"
import { boundaries } from "../eslint/index.js"
import { noServerInClient } from "../eslint/rules/no-server-in-client.js"

const linter = new Linter({ configType: "flat" })

function lint(code: string, rules: Linter.Config["rules"]): string[] {
  return linter
    .verify(
      code,
      [
        {
          files: ["**/*.js"],
          languageOptions: { sourceType: "module" },
          ...(rules ? { rules } : {}),
        },
      ],
      "src/file.js",
    )
    .map((m) => m.message)
}

describe("core boundary", () => {
  const rules = boundaries.core.rules

  it.each(["node:fs", "fs", "@shipyard/db", "pino", "drizzle-orm"])("rejects '%s'", (source) => {
    expect(lint(`import x from "${source}"; export default x`, rules).length).toBeGreaterThan(0)
  })

  it.each(["zod", "zod/mini", "./stages", "../contracts/intake"])("allows '%s'", (source) => {
    expect(lint(`import x from "${source}"; export default x`, rules)).toEqual([])
  })
})

describe("adapter boundary", () => {
  const rules = boundaries.adapter("db").rules

  it("allows core and rejects sibling adapters and the app", () => {
    expect(lint(`import x from "@shipyard/core"; export default x`, rules)).toEqual([])
    expect(lint(`import x from "@shipyard/github"; export default x`, rules)).toHaveLength(1)
    expect(lint(`import x from "@/server/env"; export default x`, rules)).toHaveLength(1)
  })
})

describe("no-server-in-client", () => {
  const tester = new RuleTester({ languageOptions: { sourceType: "module" } })

  it("passes RuleTester cases", () => {
    tester.run("no-server-in-client", noServerInClient, {
      valid: [
        `import { env } from "@/server/env"`,
        `"use client"; import { cn } from "@/lib/utils"`,
      ],
      invalid: [
        {
          code: `"use client"; import { env } from "@/server/env"`,
          errors: [{ messageId: "forbidden" }],
        },
        { code: `"use client"; import "server-only"`, errors: [{ messageId: "forbidden" }] },
      ],
    })
  })
})
