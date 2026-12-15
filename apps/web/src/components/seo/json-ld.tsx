import { serializeJsonLd } from "@/lib/structured-data"

/** Structured data for search engines, rendered the way the Next.js JSON-LD guide recommends. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // Safe: our own data, serialized with "<" escaped so it cannot close the tag.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
