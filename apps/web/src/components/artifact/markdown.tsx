import "server-only"
import rehypeShiki from "@shikijs/rehype"
import { MarkdownAsync, type Components } from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import remarkGfm from "remark-gfm"

const components: Components = {
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer nofollow"
      className="text-text underline decoration-(--hairline-strong) underline-offset-2 hover:decoration-text"
    >
      {children}
    </a>
  ),
}

/**
 * Renders agent-written Markdown on the server. Sanitizing runs before highlighting, so only
 * Shiki's own output adds markup; raw HTML in the source is never trusted.
 */
export function ArtifactMarkdown({ source }: { source: string }) {
  return (
    <div className="artifact-md">
      <MarkdownAsync
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          rehypeSanitize,
          [
            rehypeShiki,
            {
              theme: "github-dark-default",
              langs: ["ts", "tsx", "js", "json", "bash", "diff", "sql", "css", "md"],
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
