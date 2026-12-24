import "server-only"
import rehypeShiki from "@shikijs/rehype"
import { MarkdownAsync, type Components } from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { CodeBlock } from "@/components/artifact/code-block"
import { resolveDocLink, type DocBase } from "./doc-links"
import { IntentLink } from "@/components/layout/intent-link"
import { SOURCE_UNAVAILABLE, SOURCE_URL } from "@/lib/nav"

const LINK =
  "text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"

const docComponents = (base: DocBase): Components => ({
  a: ({ href, children }) => {
    const link = resolveDocLink(href, base)
    switch (link.kind) {
      case "internal":
        return (
          <IntentLink href={link.href} className={LINK}>
            {children}
          </IntentLink>
        )
      case "anchor":
        return (
          <a href={link.href} className={LINK}>
            {children}
          </a>
        )
      case "external":
        return (
          <a href={link.href} target="_blank" rel="noreferrer" className={LINK}>
            {children}
          </a>
        )
      case "source":
        return SOURCE_URL ? (
          <a
            href={`${SOURCE_URL}/tree/main/${link.path}`}
            target="_blank"
            rel="noreferrer"
            className={LINK}
          >
            {children}
          </a>
        ) : (
          <span
            title={SOURCE_UNAVAILABLE}
            className="cursor-help text-text-muted underline decoration-dotted underline-offset-2"
          >
            {children}
            <span className="sr-only"> ({SOURCE_UNAVAILABLE.toLowerCase()})</span>
          </span>
        )
      case "text":
        return <span>{children}</span>
    }
  },
  pre: CodeBlock,
  // Wide tables scroll inside the reading column instead of widening the page.
  table: ({ children }) => (
    <div className="-mx-1 overflow-x-auto px-1">
      <table>{children}</table>
    </div>
  ),
})

const COMPONENTS: Record<DocBase, Components> = {
  docs: docComponents("docs"),
  "docs/adr": docComponents("docs/adr"),
}

/**
 * Renders the project's own docs. Same pipeline as agent artifacts (sanitize first, then
 * highlight), plus heading ids so a table of contents can link into the page.
 */
export function DocMarkdown({ source, base }: { source: string; base: DocBase }) {
  return (
    <div className="artifact-md doc-md">
      <MarkdownAsync
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          rehypeSanitize,
          rehypeSlug,
          [
            rehypeShiki,
            {
              theme: "github-dark-default",
              langs: ["ts", "tsx", "js", "json", "bash", "diff", "sql", "css", "md", "yaml"],
              fallbackLanguage: "txt",
            },
          ],
        ]}
        components={COMPONENTS[base]}
      >
        {source}
      </MarkdownAsync>
    </div>
  )
}
