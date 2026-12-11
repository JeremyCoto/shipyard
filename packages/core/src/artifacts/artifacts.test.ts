import { describe, expect, it } from "vitest"
import * as fx from "../__fixtures__/artifacts"
import {
  ARTIFACT_KINDS,
  isArtifactKind,
  parseArtifact,
  reviewArtifactKind,
  type ArtifactKind,
} from "./kinds"
import { checklistItems, listItems, numberedItems, readMarkdown, section } from "./markdown"

function issuesOf(kind: ArtifactKind, source: string): readonly string[] {
  const result = parseArtifact(kind, source)
  if (result.ok) throw new Error(`expected ${kind} to fail`)
  expect(result.error.code).toBe("invalid_artifact")
  expect(result.error.message.startsWith(`${kind}: `)).toBe(true)
  return result.error.issues
}

describe("valid artifacts", () => {
  it("parses intake ACCEPT", () => {
    const r = parseArtifact("intake", fx.intakeAccept)
    expect(r.ok && r.value.header).toEqual({
      decision: "ACCEPT",
      risk: "low",
      surfaces: ["ui"],
      rescoped: false,
    })
    expect(r.ok && r.value.summary).toHaveLength(4)
    expect(r.ok && r.value.body.startsWith("## Scope")).toBe(true)
  })

  it("parses intake NEEDS-INFO with its questions", () => {
    const r = parseArtifact("intake", fx.intakeNeedsInfo)
    expect(r.ok && r.value.questions).toEqual([
      "Do you want a weekly bar chart of focus minutes, or daily totals in a list?",
    ])
  })

  it("parses intake REJECT", () => {
    const r = parseArtifact("intake", fx.intakeReject)
    expect(r.ok && r.value.header.decision).toBe("REJECT")
    expect(r.ok && r.value.header.surfaces).toEqual(["security"])
  })

  it("parses a spec with numbered acceptance criteria", () => {
    const r = parseArtifact("spec", fx.spec)
    expect(r.ok && r.value.header.title).toBe("Add a dark/light theme toggle")
    expect(r.ok && r.value.acceptanceCriteria).toHaveLength(3)
  })

  it("parses READY and BLOCKED builds", () => {
    const ready = parseArtifact("build", fx.buildReady)
    expect(ready.ok && ready.value.acceptanceCriteria.every((c) => c.checked)).toBe(true)
    const blocked = parseArtifact("build", fx.buildBlocked)
    expect(blocked.ok && blocked.value.header.status).toBe("BLOCKED")
  })

  it("parses checks and merge_checks, ignoring headings inside code fences", () => {
    const pass = parseArtifact("checks", fx.checksPass)
    expect(pass.ok && pass.value.header).toEqual({
      gate: "PASS",
      commit: "5ab9cce24525bddb2af2ab8bf263808806e6d809",
    })
    const merge = parseArtifact("merge_checks", fx.checksFail)
    expect(merge.ok && merge.value.kind).toBe("merge_checks")
    expect(merge.ok && merge.value.header.gate).toBe("FAIL")
  })

  it.each(["review_code", "review_security", "review_ux", "review_ui"] as const)(
    "parses %s",
    (kind) => {
      const pass = parseArtifact(kind, fx.reviewPass)
      expect(pass.ok && pass.value.hasFindings).toBe(false)
      const changes = parseArtifact(kind, fx.reviewChanges)
      expect(changes.ok && changes.value.header.verdict).toBe("CHANGES")
      expect(changes.ok && changes.value.hasFindings).toBe(true)
    },
  )

  it("parses APPROVE and ESCALATE decisions", () => {
    const approve = parseArtifact("decision", fx.decisionApprove)
    expect(approve.ok && approve.value.header.decision).toBe("APPROVE")
    const escalate = parseArtifact("decision", fx.decisionEscalate)
    expect(escalate.ok && escalate.value.header.decision).toBe("ESCALATE")
  })

  it("parses human feedback and rejection", () => {
    const f = parseArtifact("feedback", fx.feedback)
    expect(f.ok && f.value.header.author).toBe("JeremyCoto")
    expect(f.ok && f.value.body).toBe("Use Intl.DateTimeFormat instead of adding date-fns.")
    expect(f.ok && f.value.summary).toEqual([])
    expect(parseArtifact("rejection", fx.rejection).ok).toBe(true)
  })

  it("accepts CRLF line endings and a BOM", () => {
    expect(parseArtifact("review_code", `\uFEFF${fx.reviewPass.replace(/\n/g, "\r\n")}`).ok).toBe(
      true,
    )
  })
})

describe("invalid artifacts", () => {
  it("reports a missing header", () => {
    expect(issuesOf("review_code", fx.invalid.noHeader)).toContain(
      "header: expected `KEY: value` lines at the top",
    )
  })

  it("reports every bad intake enum", () => {
    const issues = issuesOf("intake", fx.invalid.intakeBadEnums)
    expect(issues.filter((i) => i.startsWith("header: "))).toHaveLength(4)
    expect(issues.some((i) => i.includes("SURFACES: expected `ui, security`"))).toBe(true)
  })

  it("reports missing intake keys", () => {
    const issues = issuesOf("intake", fx.invalid.intakeMissingKeys)
    expect(issues).toEqual(
      expect.arrayContaining([
        "header: missing RISK",
        "header: missing SURFACES",
        "header: missing RESCOPED",
      ]),
    )
  })

  it("requires questions for NEEDS-INFO and forbids them otherwise", () => {
    expect(issuesOf("intake", fx.invalid.intakeNoQuestions)).toContain(
      "NEEDS-INFO requires ## Questions with at least one question",
    )
    expect(issuesOf("intake", fx.invalid.intakeQuestionsOnAccept)).toContain(
      "## Questions is only allowed with NEEDS-INFO",
    )
  })

  it("requires Scope and Why on ACCEPT", () => {
    const source =
      "DECISION: ACCEPT\nRISK: low\nSURFACES: none\nRESCOPED: yes\n\n## Summary\n- a\n- b\n- c\n"
    expect(issuesOf("intake", source)).toEqual([
      "missing section: ## Scope",
      "missing section: ## Why",
    ])
  })

  it("enforces the summary shape", () => {
    expect(issuesOf("build", fx.invalid.shortSummary)).toContain(
      "Summary must have 3 to 5 bullets (found 1)",
    )
    expect(issuesOf("review_code", fx.invalid.summaryNotFirst)).toContain(
      "## Summary must be the first section",
    )
    expect(issuesOf("review_code", fx.invalid.summaryProse)).toContain(
      "Summary must contain bullets only",
    )
    const six = fx.reviewPass.replace("- Passed with no findings", "- 1\n- 2\n- 3\n- 4")
    expect(issuesOf("review_code", six)).toContain("Summary must have 3 to 5 bullets (found 6)")
    const none = "VERDICT: PASS\n\n## Findings\nNone.\n\n## Notes\nn\n"
    expect(issuesOf("review_code", none)).toContain("missing section: ## Summary")
  })

  it("reports structural problems", () => {
    expect(issuesOf("review_code", fx.invalid.duplicateSection)).toContain(
      'section "Findings" appears more than once',
    )
    expect(issuesOf("review_code", fx.invalid.noBlankAfterHeader)).toContain(
      "header: must be followed by a blank line",
    )
    expect(issuesOf("review_code", fx.invalid.duplicateHeaderKey)).toContain(
      "header: duplicate key VERDICT",
    )
    expect(issuesOf("review_code", fx.invalid.emptySection)).toContain(
      "section ## Findings is empty",
    )
  })

  it("requires findings for CHANGES", () => {
    expect(issuesOf("review_ux", fx.invalid.changesWithoutFindings)).toContain(
      "CHANGES requires at least one finding (`path:line` + problem + fix)",
    )
  })

  it("validates spec title, sections and numbered criteria", () => {
    expect(issuesOf("spec", fx.invalid.specNoTitle)).toContain(
      "header: expected a `# <title>` line at the top",
    )
    expect(issuesOf("spec", fx.invalid.specUnnumberedCriteria)).toContain(
      "## Acceptance criteria must be a numbered list with at least one item",
    )
    expect(issuesOf("spec", "# T\n\n## Summary\n- a\n- b\n- c\n")).toHaveLength(5)
  })

  it("validates build checklists and BLOCKED reasons", () => {
    expect(issuesOf("build", fx.invalid.buildNoChecklist)).toContain(
      "## Acceptance criteria must be a checklist (`- [x] …`) with evidence",
    )
    expect(issuesOf("build", fx.invalid.buildBlockedNoReason)).toContain(
      "missing section: ## Blocked",
    )
    expect(issuesOf("build", "STATUS: DONE\n\n## Summary\n- a\n- b\n- c\n")[0]).toMatch(
      /^header: STATUS: /,
    )
  })

  it("reports missing list sections", () => {
    expect(issuesOf("build", "STATUS: READY\n\n## Summary\n- a\n- b\n- c\n")).toContain(
      "missing section: ## Acceptance criteria",
    )
    expect(issuesOf("review_code", "VERDICT: CHANGES\n\n## Summary\n- a\n- b\n- c\n")).toEqual([
      "missing section: ## Findings",
      "missing section: ## Notes",
      "CHANGES requires at least one finding (`path:line` + problem + fix)",
    ])
  })

  it("allows blank lines between summary bullets", () => {
    expect(
      parseArtifact("review_code", fx.reviewPass.replace("- The store", "\n- The store")).ok,
    ).toBe(true)
  })

  it("validates checks", () => {
    expect(issuesOf("checks", fx.invalid.checksBadSha)).toContain(
      "header: COMMIT: expected a 7–40 character hex SHA",
    )
    expect(
      issuesOf("merge_checks", "GATE: PASS\nCOMMIT: abcdef1\n\n## Summary\n- a\n- b\n- c\n"),
    ).toEqual(["missing section: ## Protected paths", "missing section: ## Log"])
  })

  it("validates decisions", () => {
    expect(issuesOf("decision", fx.invalid.decisionNoVerdict)).toContain(
      "header: expected a verdict on the first line",
    )
    expect(issuesOf("decision", fx.invalid.decisionHeading)).toContain(
      "header: expected a verdict on the first line",
    )
    expect(issuesOf("decision", fx.invalid.escalateNoQuestion)).toContain(
      "missing section: ## For the human",
    )
    expect(issuesOf("decision", "MAYBE\n\n## Summary\n- a\n- b\n- c\n")[0]).toMatch(
      /^header: VERDICT: /,
    )
    expect(issuesOf("decision", "APPROVE\n\n## Summary\n- a\n- b\n- c\n")).toHaveLength(2)
  })

  it("validates human artifacts", () => {
    expect(issuesOf("feedback", fx.invalid.humanBadAuthor)).toContain(
      "header: AUTHOR: expected a GitHub login",
    )
    expect(issuesOf("rejection", fx.invalid.humanEmpty)).toContain("the human's text is empty")
  })
})

describe("kind helpers", () => {
  it("guards kinds and maps reviewer kinds", () => {
    expect(ARTIFACT_KINDS.every(isArtifactKind)).toBe(true)
    expect(isArtifactKind("summary")).toBe(false)
    expect(reviewArtifactKind("security")).toBe("review_security")
  })
})

describe("markdown helpers", () => {
  it("reads documents without a summary or header", () => {
    const { doc, issues } = readMarkdown("free text\n\n## A\nx", {
      headerStyle: "none",
      requireSummary: false,
    })
    expect(issues).toEqual([])
    expect(doc.body).toBe("free text\n\n## A\nx")
    expect(section(doc, "a")).toBe("x")
    expect(section(doc, "missing")).toBeUndefined()
  })

  it("returns an empty body when nothing follows the summary", () => {
    const { doc } = readMarkdown("K: v\n\n## Summary\n- a\n- b\n- c", {
      headerStyle: "keys",
      requireSummary: true,
    })
    expect(doc.body).toBe("")
  })

  it("accepts a header with no content after it", () => {
    const { issues } = readMarkdown("K: v", { headerStyle: "keys", requireSummary: false })
    expect(issues).toEqual([])
  })

  it("extracts list items", () => {
    expect(numberedItems("1. one\n2) two\n- three")).toEqual(["one", "two"])
    expect(listItems("- a\n* b\n3. c\ntext")).toEqual(["a", "b", "c"])
    expect(checklistItems("- [x] a\n1. [ ] b\n2. [X] c\n- d")).toEqual([
      { checked: true, text: "a" },
      { checked: false, text: "b" },
      { checked: true, text: "c" },
    ])
  })

  it("treats ~~~ fences like backtick fences", () => {
    const { doc } = readMarkdown("K: v\n\n## Log\n~~~\n## inside\n~~~", {
      headerStyle: "keys",
      requireSummary: false,
    })
    expect(section(doc, "Log")).toBe("~~~\n## inside\n~~~")
  })
})
