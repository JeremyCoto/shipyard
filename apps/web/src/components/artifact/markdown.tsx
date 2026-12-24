import "server-only"
import rehypeShiki from "@shikijs/rehype"
import { MarkdownAsync, type Components } from "react-markdown"
import rehypeSanitize from "rehype-sanitize"
import remarkGfm from "remark-gfm"
import type { ReactNode } from "react"
import { splitHeader, topHeading } from "@/lib/markdown-outline"
import { CodeBlock } from "./code-block"

const shared: Components = {
  pre: CodeBlock,
  // A read-only checklist mark rather than a disabled checkbox: nothing to focus, nothing the
  // browser restyles between the server and the client.
  input: ({ type, checked }) =>
    type === "checkbox" ? (
      <span
        role="img"
        aria-label={checked === true ? "Done" : "Not done"}
        data-checked={checked === true ? "" : undefined}
        className="md-check"
      />
    ) : null,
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

type Level = 1 | 2 | 3 | 4 | 5 | 6

const TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const

/**
 * The artifact sits under the page's own headings, so its shallowest heading goes one level
 * below the artifact's title and deeper ones follow, down to h6. The class keeps each level's
 * look from the source.
 */
function headings(below: Level, top: number): Components {
  const at = (depth: number) => TAGS[Math.min(below + depth - top + 1, 6) - 1] ?? "h6"
  const look = ["md-h1", "md-h2", "md-h3", "md-h3", "md-h3", "md-h3"] as const
  return Object.fromEntries(
    TAGS.map((tag, depth) => {
      const Tag = at(depth + 1)
      const className = look[depth]
      return [
        tag,
        ({ children }: { children?: ReactNode }) => <Tag className={className}>{children}</Tag>,
      ]
    }),
  )
}

/**
 * Renders agent-written Markdown on the server. Sanitizing runs before highlighting, so only
 * Shiki's own output adds markup; raw HTML in the source is never trusted.
 */
export function ArtifactMarkdown({ source, below = 3 }: { source: string; below?: Level }) {
  const { fields, body } = splitHeader(source)
  return (
    <div className="artifact-md">
      {fields.length > 0 ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-mono text-footnote">
          {fields.map((field) => (
            <div key={field.key} className="contents">
              <dt className="text-text-muted">{field.key}</dt>
              <dd className="[overflow-wrap:anywhere] text-text">{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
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
        components={{ ...shared, ...headings(below, topHeading(body)) }}
      >
        {body}
      </MarkdownAsync>
    </div>
  )
}
