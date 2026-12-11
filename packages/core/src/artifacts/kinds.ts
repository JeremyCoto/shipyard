import { z } from "zod"
import { err, ok, type Result } from "../result"
import { RISK_LEVELS, parseSurfaces, type RiskLevel, type Surface } from "../risk"
import type { ReviewerKind } from "../roles"
import {
  checklistItems,
  listItems,
  numberedItems,
  readMarkdown,
  section,
  type ChecklistItem,
  type HeaderStyle,
  type MarkdownDocument,
} from "./markdown"

/** Every artifact kind stored in `artifacts.kind`. */
export const ARTIFACT_KINDS = [
  "intake",
  "spec",
  "build",
  "checks",
  "merge_checks",
  "review_code",
  "review_security",
  "review_ux",
  "review_ui",
  "decision",
  "feedback",
  "rejection",
] as const
/** One of {@link ARTIFACT_KINDS}. */
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number]

/** Artifact kind written by a reviewer. */
export type ReviewArtifactKind = `review_${ReviewerKind}`

/** Why an artifact failed its contract: one line per problem, ready to show to an agent or a human. */
export interface ArtifactParseError {
  readonly code: "invalid_artifact"
  readonly kind: ArtifactKind
  readonly issues: readonly string[]
  readonly message: string
}

interface Base<K extends ArtifactKind, H> {
  readonly kind: K
  readonly header: H
  readonly summary: readonly string[]
  readonly body: string
}

/** Intake's verdict on an issue. */
export type IntakeDecision = "ACCEPT" | "NEEDS-INFO" | "REJECT"
/** `intake.md`: decision, risk, surfaces and, for NEEDS-INFO, the questions. */
export type IntakeArtifact = Base<
  "intake",
  { decision: IntakeDecision; risk: RiskLevel; surfaces: Surface[]; rescoped: boolean }
> & { readonly questions: readonly string[] }

/** `spec.md`: title and numbered, verifiable acceptance criteria. */
export type SpecArtifact = Base<"spec", { title: string }> & {
  readonly acceptanceCriteria: readonly string[]
}

/** Builder's outcome for a round. */
export type BuildStatus = "READY" | "BLOCKED"
/** `build.md`: status and the acceptance checklist with evidence. */
export type BuildArtifact = Base<"build", { status: BuildStatus }> & {
  readonly acceptanceCriteria: readonly ChecklistItem[]
}

/** Result of `checks.sh` plus the protected-paths check. */
export type GateResult = "PASS" | "FAIL"
/** `checks.md` / `merge_checks.md`: gate result for one commit. */
export type ChecksArtifact = Base<"checks" | "merge_checks", { gate: GateResult; commit: string }>

/** A reviewer's verdict. */
export type Verdict = "PASS" | "CHANGES"
/** `review_*.md`: verdict and whether it carries findings. */
export type ReviewArtifact = Base<ReviewArtifactKind, { verdict: Verdict }> & {
  readonly hasFindings: boolean
}

/** The approver's final call. */
export type ApproverDecision = "APPROVE" | "ESCALATE"
/** `decision.md`: APPROVE or ESCALATE. */
export type DecisionArtifact = Base<"decision", { decision: ApproverDecision }>

/** Feedback or rejection written by a human, with its author. */
export type HumanArtifact = Base<"feedback" | "rejection", { author: string }>

/** Any parsed artifact. */
export type Artifact =
  | IntakeArtifact
  | SpecArtifact
  | BuildArtifact
  | ChecksArtifact
  | ReviewArtifact
  | DecisionArtifact
  | HumanArtifact

interface ArtifactByKind {
  intake: IntakeArtifact
  spec: SpecArtifact
  build: BuildArtifact
  checks: ChecksArtifact
  merge_checks: ChecksArtifact
  review_code: ReviewArtifact
  review_security: ReviewArtifact
  review_ux: ReviewArtifact
  review_ui: ReviewArtifact
  decision: DecisionArtifact
  feedback: HumanArtifact
  rejection: HumanArtifact
}

/** The typed artifact a kind parses to. */
export type ArtifactOf<K extends ArtifactKind> = ArtifactByKind[K]

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/

const intakeHeader = z.object({
  DECISION: z.enum(["ACCEPT", "NEEDS-INFO", "REJECT"]),
  RISK: z.enum(RISK_LEVELS),
  SURFACES: z.string().transform((value, ctx) => {
    const surfaces = parseSurfaces(value)
    if (surfaces === null) {
      ctx.addIssue({
        code: "custom",
        message: "expected `ui, security`, `ui`, `security` or `none`",
      })
      return z.NEVER
    }
    return surfaces
  }),
  RESCOPED: z.enum(["yes", "no"]).transform((v) => v === "yes"),
})
const buildHeader = z.object({ STATUS: z.enum(["READY", "BLOCKED"]) })
const checksHeader = z.object({
  GATE: z.enum(["PASS", "FAIL"]),
  COMMIT: z.string().regex(/^[0-9a-f]{7,40}$/, "expected a 7–40 character hex SHA"),
})
const reviewHeader = z.object({ VERDICT: z.enum(["PASS", "CHANGES"]) })
const decisionHeader = z.object({ VERDICT: z.enum(["APPROVE", "ESCALATE"]) })
const humanHeader = z.object({ AUTHOR: z.string().regex(GITHUB_LOGIN, "expected a GitHub login") })
const titleHeader = z.object({ TITLE: z.string().min(1) })

function headerIssues(error: z.ZodError, header: Readonly<Record<string, string>>): string[] {
  return error.issues.map((i) => {
    const key = i.path.join(".")
    return key in header ? `header: ${key}: ${i.message}` : `header: missing ${key}`
  })
}

function requireSections(doc: MarkdownDocument, names: readonly string[], issues: string[]): void {
  for (const name of names) {
    const content = section(doc, name)
    if (content === undefined) issues.push(`missing section: ## ${name}`)
    else if (content.length === 0) issues.push(`section ## ${name} is empty`)
  }
}

function fail(kind: ArtifactKind, issues: string[]): Result<never, ArtifactParseError> {
  return err({ code: "invalid_artifact", kind, issues, message: `${kind}: ${issues.join("; ")}` })
}

interface Context<H> {
  doc: MarkdownDocument
  header: H
  issues: string[]
}

function start<S extends z.ZodType>(
  source: string,
  style: HeaderStyle,
  schema: S,
  requireSummary = true,
): { ctx: Context<z.output<S>> | null; issues: string[] } {
  const { doc, issues } = readMarkdown(source, { headerStyle: style, requireSummary })
  const parsed = schema.safeParse(doc.header)
  if (!parsed.success) {
    issues.push(...headerIssues(parsed.error, doc.header))
    return { ctx: null, issues }
  }
  return { ctx: { doc, header: parsed.data, issues }, issues }
}

function base<K extends ArtifactKind>(kind: K, doc: MarkdownDocument) {
  return { kind, summary: doc.summary, body: doc.body }
}

function parseIntake(source: string): Result<IntakeArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "keys", intakeHeader)
  if (!ctx) return fail("intake", issues)
  const { doc, header } = ctx
  const decision = header.DECISION
  requireSections(doc, decision === "ACCEPT" ? ["Scope", "Why"] : ["Why"], issues)
  const questions = listItems(section(doc, "Questions") ?? "")
  if (decision === "NEEDS-INFO" && questions.length === 0) {
    issues.push("NEEDS-INFO requires ## Questions with at least one question")
  }
  if (decision !== "NEEDS-INFO" && section(doc, "Questions") !== undefined) {
    issues.push("## Questions is only allowed with NEEDS-INFO")
  }
  if (issues.length > 0) return fail("intake", issues)
  return ok({
    ...base("intake", doc),
    header: { decision, risk: header.RISK, surfaces: header.SURFACES, rescoped: header.RESCOPED },
    questions,
  })
}

const SPEC_SECTIONS = [
  "Requirements",
  "Acceptance criteria",
  "Files",
  "Out of scope",
  "Assumptions",
] as const

function parseSpec(source: string): Result<SpecArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "title", titleHeader)
  if (!ctx) return fail("spec", issues)
  const { doc, header } = ctx
  requireSections(doc, SPEC_SECTIONS, issues)
  const acceptanceCriteria = numberedItems(section(doc, "Acceptance criteria") ?? "")
  if (section(doc, "Acceptance criteria") && acceptanceCriteria.length === 0) {
    issues.push("## Acceptance criteria must be a numbered list with at least one item")
  }
  if (issues.length > 0) return fail("spec", issues)
  return ok({ ...base("spec", doc), header: { title: header.TITLE }, acceptanceCriteria })
}

function parseBuild(source: string): Result<BuildArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "keys", buildHeader)
  if (!ctx) return fail("build", issues)
  const { doc, header } = ctx
  const status = header.STATUS
  requireSections(
    doc,
    status === "BLOCKED"
      ? ["Changes", "Acceptance criteria", "Validation", "Log", "Blocked"]
      : ["Changes", "Acceptance criteria", "Validation", "Log"],
    issues,
  )
  const acceptanceCriteria = checklistItems(section(doc, "Acceptance criteria") ?? "")
  if (section(doc, "Acceptance criteria") && acceptanceCriteria.length === 0) {
    issues.push("## Acceptance criteria must be a checklist (`- [x] …`) with evidence")
  }
  if (issues.length > 0) return fail("build", issues)
  return ok({ ...base("build", doc), header: { status }, acceptanceCriteria })
}

function parseChecks(
  kind: "checks" | "merge_checks",
  source: string,
): Result<ChecksArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "keys", checksHeader)
  if (!ctx) return fail(kind, issues)
  const { doc, header } = ctx
  requireSections(doc, ["Protected paths", "Log"], issues)
  if (issues.length > 0) return fail(kind, issues)
  return ok({ ...base(kind, doc), header: { gate: header.GATE, commit: header.COMMIT } })
}

function parseReview(
  kind: ReviewArtifactKind,
  source: string,
): Result<ReviewArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "keys", reviewHeader)
  if (!ctx) return fail(kind, issues)
  const { doc, header } = ctx
  requireSections(doc, ["Findings", "Notes"], issues)
  const findings = section(doc, "Findings") ?? ""
  const hasFindings = findings.length > 0 && !/^none\.?$/i.test(findings.trim())
  if (header.VERDICT === "CHANGES" && !hasFindings) {
    issues.push("CHANGES requires at least one finding (`path:line` + problem + fix)")
  }
  if (issues.length > 0) return fail(kind, issues)
  return ok({ ...base(kind, doc), header: { verdict: header.VERDICT }, hasFindings })
}

function parseDecision(source: string): Result<DecisionArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "verdict", decisionHeader)
  if (!ctx) return fail("decision", issues)
  const { doc, header } = ctx
  const decision = header.VERDICT
  requireSections(
    doc,
    decision === "ESCALATE"
      ? ["Why", "Acceptance criteria", "For the human"]
      : ["Why", "Acceptance criteria"],
    issues,
  )
  if (issues.length > 0) return fail("decision", issues)
  return ok({ ...base("decision", doc), header: { decision } })
}

function parseHuman(
  kind: "feedback" | "rejection",
  source: string,
): Result<HumanArtifact, ArtifactParseError> {
  const { ctx, issues } = start(source, "keys", humanHeader, false)
  if (!ctx) return fail(kind, issues)
  const { doc, header } = ctx
  if (doc.body.length === 0) issues.push("the human's text is empty")
  if (issues.length > 0) return fail(kind, issues)
  return ok({ ...base(kind, doc), header: { author: header.AUTHOR } })
}

/**
 * Validates an artifact against the contract for its kind (section 8.5).
 * Returns the typed artifact or every problem found, never just the first.
 */
export function parseArtifact<K extends ArtifactKind>(
  kind: K,
  source: string,
): Result<ArtifactOf<K>, ArtifactParseError>
export function parseArtifact(
  kind: ArtifactKind,
  source: string,
): Result<Artifact, ArtifactParseError> {
  switch (kind) {
    case "intake":
      return parseIntake(source)
    case "spec":
      return parseSpec(source)
    case "build":
      return parseBuild(source)
    case "checks":
    case "merge_checks":
      return parseChecks(kind, source)
    case "review_code":
    case "review_security":
    case "review_ux":
    case "review_ui":
      return parseReview(kind, source)
    case "decision":
      return parseDecision(source)
    case "feedback":
    case "rejection":
      return parseHuman(kind, source)
  }
}

/** Type guard for untrusted input. */
export function isArtifactKind(value: unknown): value is ArtifactKind {
  return typeof value === "string" && (ARTIFACT_KINDS as readonly string[]).includes(value)
}

/** Artifact kind written by a reviewer of the given kind. */
export function reviewArtifactKind(kind: ReviewerKind): ReviewArtifactKind {
  return `review_${kind}`
}
