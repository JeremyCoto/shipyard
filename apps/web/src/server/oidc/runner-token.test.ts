import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from "jose"
import { beforeAll, describe, expect, it } from "vitest"
import { createRunnerTokenVerifier } from "./runner-token"

const ISSUER = "https://token.actions.githubusercontent.com"
const REPO = "JeremyCoto/shipyard-playground"
const WORKFLOW_REF = `${REPO}/.github/workflows/factory.yml@refs/heads/main`

let privateKey: CryptoKey
let otherKey: CryptoKey
let jwk: JWK

beforeAll(async () => {
  const pair = await generateKeyPair("RS256")
  privateKey = pair.privateKey
  jwk = { ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" }
  otherKey = (await generateKeyPair("RS256")).privateKey
})

function verifier() {
  return createRunnerTokenVerifier({
    issuer: ISSUER,
    audience: "shipyard",
    keys: createLocalJWKSet({ keys: [jwk] }),
    owner: "JeremyCoto",
    repo: "shipyard-playground",
    workflow: "factory.yml",
  })
}

interface TokenOptions {
  claims?: Record<string, unknown>
  key?: CryptoKey
  issuer?: string
  audience?: string
  expiresIn?: string | number
}

async function token(options: TokenOptions = {}) {
  return new SignJWT({
    repository: REPO,
    workflow_ref: WORKFLOW_REF,
    event_name: "workflow_dispatch",
    run_id: "9876543210",
    run_attempt: "1",
    ...options.claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(options.issuer ?? ISSUER)
    .setAudience(options.audience ?? "shipyard")
    .setIssuedAt()
    .setExpirationTime(options.expiresIn ?? "5m")
    .sign(options.key ?? privateKey)
}

describe("runner token verification", () => {
  it("accepts a token from our workflow on the base branch", async () => {
    const result = await verifier()(`Bearer ${await token()}`, "main")
    expect(result).toEqual({
      ok: true,
      identity: {
        repository: REPO,
        runId: 9876543210,
        runAttempt: 1,
        runUrl: `https://github.com/${REPO}/actions/runs/9876543210`,
        environment: null,
      },
    })
  })

  it("reports the environment a job runs in, which tells the push job from the agent's", async () => {
    const signed = await token({ claims: { environment: "shipyard-push" } })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: true,
      identity: { environment: "shipyard-push" },
    })
  })

  it.each([
    ["no header", null, "missing_token"],
    ["a non-bearer header", "Basic abc", "missing_token"],
  ])("rejects %s", async (_label, header, error) => {
    expect(await verifier()(header, "main")).toMatchObject({ ok: false, error })
  })

  it("rejects a token signed by a key that is not GitHub's", async () => {
    const signed = await token({ key: otherKey })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "invalid_token",
    })
  })

  it.each<[string, TokenOptions]>([
    ["another issuer", { issuer: "https://evil.example" }],
    ["another audience", { audience: "someone-else" }],
    ["an expired token", { expiresIn: Math.floor(Date.now() / 1000) - 120 }],
  ])("rejects %s", async (_label, options) => {
    const signed = await token(options)
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "invalid_token",
    })
  })

  it("rejects a token without the Actions claims", async () => {
    const signed = await token({ claims: { run_id: "not-a-number" } })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "invalid_token",
    })
  })

  it("rejects a token from another repository", async () => {
    const signed = await token({ claims: { repository: "someone/fork" } })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "wrong_repository",
    })
  })

  it("rejects the workflow run from a feature branch, where it could have been edited", async () => {
    const signed = await token({
      claims: { workflow_ref: `${REPO}/.github/workflows/factory.yml@refs/heads/factory/012-x` },
    })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "wrong_workflow",
    })
  })

  it("rejects another workflow file in the same repository", async () => {
    const signed = await token({
      claims: { workflow_ref: `${REPO}/.github/workflows/ci.yml@refs/heads/main` },
    })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "wrong_workflow",
    })
  })

  it("rejects a run that was not started by the control plane", async () => {
    const signed = await token({ claims: { event_name: "push" } })
    expect(await verifier()(`Bearer ${signed}`, "main")).toMatchObject({
      ok: false,
      error: "wrong_event",
    })
  })
})
