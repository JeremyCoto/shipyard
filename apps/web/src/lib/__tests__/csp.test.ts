import { describe, expect, it } from "vitest"
import { buildCsp } from "../csp"

const directive = (csp: string, name: string): string[] =>
  csp
    .split("; ")
    .find((d) => d.startsWith(`${name} `) || d === name)
    ?.split(" ")
    .slice(1) ?? []

describe("buildCsp", () => {
  const prod = buildCsp({
    nonce: "abc123",
    supabaseUrl: "https://abcdefghijklmnopqrst.supabase.co",
    isDev: false,
    isSecure: true,
  })

  it("lets only scripts carrying this request's nonce run", () => {
    expect(directive(prod, "script-src")).toEqual(["'self'", "'nonce-abc123'", "'strict-dynamic'"])
    expect(prod).not.toContain("unsafe-eval")
  })

  it("reaches Supabase over https and wss, and nothing else outside the origin", () => {
    expect(directive(prod, "connect-src")).toEqual([
      "'self'",
      "https://abcdefghijklmnopqrst.supabase.co",
      "wss://abcdefghijklmnopqrst.supabase.co",
    ])
  })

  it("lets sign-in forms hand over to Supabase and GitHub only", () => {
    expect(directive(prod, "form-action")).toEqual([
      "'self'",
      "https://abcdefghijklmnopqrst.supabase.co",
      "https://github.com",
    ])
  })

  it("refuses framing, plugins and base rewrites, and upgrades http", () => {
    expect(directive(prod, "frame-ancestors")).toEqual(["'none'"])
    expect(directive(prod, "object-src")).toEqual(["'none'"])
    expect(directive(prod, "base-uri")).toEqual(["'self'"])
    expect(prod.split("; ")).toContain("upgrade-insecure-requests")
  })

  it("allows eval and plain websockets only on the development server", () => {
    const dev = buildCsp({
      nonce: "n",
      supabaseUrl: "http://127.0.0.1:54321",
      isDev: true,
      isSecure: false,
    })
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'")
    expect(directive(dev, "connect-src")).toEqual([
      "'self'",
      "http://127.0.0.1:54321",
      "ws://127.0.0.1:54321",
      "ws:",
    ])
    expect(dev).not.toContain("upgrade-insecure-requests")
  })

  it("upgrades http only on a page served over https, so a local production build still loads", () => {
    const local = buildCsp({ nonce: "n", supabaseUrl: undefined, isDev: false, isSecure: false })
    expect(local).not.toContain("upgrade-insecure-requests")
    expect(directive(local, "script-src")).not.toContain("'unsafe-eval'")
  })

  it("leaves Supabase out when its URL is missing or not http", () => {
    for (const supabaseUrl of [undefined, "", "not a url", "javascript:alert(1)"]) {
      const csp = buildCsp({ nonce: "n", supabaseUrl, isDev: false, isSecure: true })
      expect(directive(csp, "connect-src")).toEqual(["'self'"])
    }
  })
})
