import { describe, expect, it } from "vitest"
import { serializeJsonLd, siteJsonLd } from "../structured-data"

type Node = Record<string, unknown>

function nodes(sourceUrl: string | null): Node[] {
  const data = siteJsonLd({ siteUrl: "https://shipyard.example/", sourceUrl })
  expect(data["@context"]).toBe("https://schema.org")
  return data["@graph"] as Node[]
}

describe("siteJsonLd", () => {
  it("describes the website and the application with absolute, slash-free URLs", () => {
    const [site, app] = nodes(null)
    expect(site).toMatchObject({
      "@type": "WebSite",
      url: "https://shipyard.example",
      name: "Shipyard",
    })
    expect(app).toMatchObject({
      "@type": "SoftwareApplication",
      applicationCategory: "DeveloperApplication",
      license: "https://opensource.org/licenses/MIT",
      author: { "@type": "Person", name: "Jeremy Coto" },
    })
  })

  it("names the repository only once it is public, on a source-code node", () => {
    expect(nodes(null)).toHaveLength(2)
    const [, app, source] = nodes("https://github.com/JeremyCoto/shipyard")
    expect(app).not.toHaveProperty("codeRepository")
    expect(app).toHaveProperty("isBasedOn", { "@id": "https://shipyard.example/#source" })
    expect(source).toMatchObject({
      "@type": "SoftwareSourceCode",
      "@id": "https://shipyard.example/#source",
      codeRepository: "https://github.com/JeremyCoto/shipyard",
      programmingLanguage: "TypeScript",
    })
  })
})

describe("serializeJsonLd", () => {
  it("escapes < so a value can never close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" })
    expect(out).not.toContain("<")
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>" })
  })
})
