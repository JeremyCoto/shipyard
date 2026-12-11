// Forbids a "use client" module from importing server-only code.
// The `server-only` package catches this at build time; this rule catches it in the editor.

const DEFAULT_PATTERNS = ["@/server/", "@/server", "server-only"]

/**
 * @param {string} source
 * @param {readonly string[]} patterns
 */
function matches(source, patterns) {
  return patterns.some((p) => source === p || (p.endsWith("/") && source.startsWith(p)))
}

/** @type {import("eslint").Rule.RuleModule} */
export const noServerInClient = {
  meta: {
    type: "problem",
    docs: { description: "Disallow importing server modules from Client Components" },
    schema: [
      {
        type: "object",
        properties: { patterns: { type: "array", items: { type: "string" } } },
        additionalProperties: false,
      },
    ],
    messages: {
      forbidden: "'{{source}}' is server-only and cannot be imported from a \"use client\" module.",
    },
  },
  create(context) {
    /** @type {{ patterns?: string[] }} */
    const options = context.options[0] ?? {}
    const patterns = options.patterns ?? DEFAULT_PATTERNS
    const isClient = context.sourceCode.ast.body.some(
      (node) =>
        node.type === "ExpressionStatement" &&
        node.expression.type === "Literal" &&
        node.expression.value === "use client",
    )
    if (!isClient) return {}

    return {
      ImportDeclaration(node) {
        const source = String(node.source.value)
        // Type-only imports are erased at compile time, so they are safe.
        const isTypeOnly = "importKind" in node && node.importKind === "type"
        if (!isTypeOnly && matches(source, patterns)) {
          context.report({ node, messageId: "forbidden", data: { source } })
        }
      },
    }
  },
}
