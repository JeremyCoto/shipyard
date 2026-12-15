import "server-only"
import rehypeShiki from "@shikijs/rehype"
import { MarkdownAsync, type Components } from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { resolveDocLink } from "./doc-links"
import { IntentLink } from "@/components/layout/intent-link"

const LINK = "text-accent underline-offset-2 hover:underline"

const components: Components = {
  a: ({ href, children }) => {
    const link = resolveDocLink(href)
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
      case "text":
        return <span>{children}</span>
    }
  },
  // Wide tables scroll inside the reading column instead of widening the page.
  table: ({ children }) => (
    <div className="-mx-1 overflow-x-auto px-1">
      <table>{children}</table>
    </div>
  ),
}

/**
 * Renders the project's own docs. Same pipeline as agent artifacts (sanitize first, then
 * highlight), plus heading ids so a table of contents can link into the page.
 */
export function DocMarkdown({ source }: { source: string }) {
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
        components={components}
      >
        {source}
      </MarkdownAsync>
    </div>
  )
}
