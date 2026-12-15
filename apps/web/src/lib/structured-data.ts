/** What the site says about itself to search engines: only facts already shown on the site. */
export interface SiteIdentity {
  siteUrl: string
  /** The public repository, once there is one. */
  sourceUrl: string | null
}

const SITE_NAME = "Shipyard"
export const SITE_DESCRIPTION =
  "Issues in. Reviewed pull requests out. Humans on the judgment calls. A live, multi-agent software factory with a deterministic gate."
const AUTHOR = "Jeremy Coto"
const LICENSE = "https://opensource.org/licenses/MIT"

/** schema.org identity for the whole site: the website and the application it presents. */
export function siteJsonLd({ siteUrl, sourceUrl }: SiteIdentity): Record<string, unknown> {
  const url = siteUrl.replace(/\/$/, "")
  const author = { "@type": "Person", name: AUTHOR }
  // schema.org puts codeRepository on SoftwareSourceCode, not on the application itself.
  const source = sourceUrl
    ? {
        "@type": "SoftwareSourceCode",
        "@id": `${url}/#source`,
        name: SITE_NAME,
        codeRepository: sourceUrl,
        programmingLanguage: "TypeScript",
        license: LICENSE,
        author,
      }
    : null
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        url,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "en",
        author,
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}/#app`,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        url,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Web",
        license: LICENSE,
        author,
        ...(source ? { isBasedOn: { "@id": source["@id"] } } : {}),
      },
      ...(source ? [source] : []),
    ],
  }
}

/**
 * JSON for a script tag. JSON.stringify does not escape "<", so "</script>" inside a value
 * could close the tag; escaping it is the mitigation the Next.js JSON-LD guide gives.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c")
}
