import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { CodeBlock } from "../code-block"

describe("CodeBlock", () => {
  it("takes keyboard focus and keeps the highlighter's class and colours", () => {
    const html = renderToStaticMarkup(
      <CodeBlock className="shiki github-dark-default" style={{ backgroundColor: "#0d1117" }}>
        <code>pnpm install</code>
      </CodeBlock>,
    )
    expect(html).toMatch(/^<pre /)
    expect(html).toContain('tabindex="0"')
    expect(html).toContain("shiki github-dark-default")
    expect(html).toContain("background-color:#0d1117")
    expect(html).not.toContain("node=")
  })
})
