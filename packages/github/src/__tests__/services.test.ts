import { delay, http, HttpResponse } from "msw"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"
import {
  accountIdOf,
  addLabels,
  closeIssue,
  createIssue,
  dispatchWorkflow,
  ensureLabels,
  hasAtLeast,
  isPullRequestMerged,
  markReadyForReview,
  isBehind,
  mergePullRequest,
  openDraftPullRequest,
  permissionOf,
  publishCheckRun,
  readIssue,
  readIssueThread,
  removeLabel,
  updateBranch,
  upsertComment,
} from "../services"
import { API, client, R, REPO, server, tokenHandler, tokenRequests } from "./helpers"

const API_GRAPHQL = `${API}/graphql`

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" })
})
beforeEach(() => {
  tokenRequests.count = 0
  server.use(tokenHandler)
})
afterEach(() => {
  server.resetHandlers()
})
afterAll(() => {
  server.close()
})

const pr = (n: number, draft = true) => ({
  number: n,
  html_url: `https://github.com/acme/playground/pull/${String(n)}`,
  node_id: `PR_${String(n)}`,
  head: { sha: "abc123" },
  draft,
})

describe("client", () => {
  it("reuses one installation token across calls", async () => {
    server.use(http.post(`${R}/issues/7/labels`, () => HttpResponse.json([])))
    const gh = await client()
    await addLabels(gh, REPO, 7, ["factory"])
    await addLabels(gh, REPO, 7, ["factory"])
    expect(tokenRequests.count).toBe(1)
  })

  it("waits out a secondary rate limit and retries", async () => {
    let calls = 0
    server.use(
      http.post(`${R}/issues/7/labels`, () => {
        calls += 1
        return calls === 1
          ? HttpResponse.json(
              { message: "You have exceeded a secondary rate limit" },
              { status: 403, headers: { "retry-after": "1" } },
            )
          : HttpResponse.json([])
      }),
    )
    await addLabels(await client(), REPO, 7, ["factory"])
    expect(calls).toBe(2)
  })

  it("waits for the primary rate limit to reset, then retries", async () => {
    let calls = 0
    server.use(
      http.post(`${R}/issues/7/labels`, () => {
        calls += 1
        const reset = String(Math.ceil(Date.now() / 1000) + 1)
        return calls === 1
          ? HttpResponse.json(
              { message: "API rate limit exceeded" },
              {
                status: 403,
                headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": reset },
              },
            )
          : HttpResponse.json([])
      }),
    )
    await addLabels(await client(), REPO, 7, ["factory"])
    expect(calls).toBe(2)
  })

  it("stops retrying a rate limit that does not lift", async () => {
    let calls = 0
    server.use(
      http.post(`${R}/issues/7/labels`, () => {
        calls += 1
        return HttpResponse.json(
          { message: "You have exceeded a secondary rate limit" },
          { status: 403, headers: { "retry-after": "1" } },
        )
      }),
    )
    await expect(addLabels(await client(), REPO, 7, ["factory"])).rejects.toThrow(
      "secondary rate limit",
    )
    expect(calls).toBe(3)
  })

  it("retries a transient server error, but not a refusal", async () => {
    let calls = 0
    server.use(
      http.post(`${R}/issues/7/labels`, () => {
        calls += 1
        return calls === 1
          ? HttpResponse.json({ message: "Server Error" }, { status: 502 })
          : HttpResponse.json([])
      }),
    )
    await addLabels(await client(), REPO, 7, ["factory"])
    expect(calls).toBe(2)
  })

  it("gives up on a request that hangs past its timeout", async () => {
    server.use(
      http.get(`${R}/labels/:name`, async () => {
        await delay(2_000)
        return HttpResponse.json({})
      }),
    )
    const gh = await client({ timeoutMs: 50, retries: 0 })
    await expect(
      ensureLabels(gh, REPO, [{ name: "x", color: "000000", description: "" }]),
    ).rejects.toThrow()
  })
})

describe("closeIssue", () => {
  it("closes the issue as not planned", async () => {
    let body: unknown
    server.use(
      http.patch(`${R}/issues/7`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ number: 7 })
      }),
    )
    await closeIssue(await client(), REPO, 7)
    expect(body).toEqual({ state: "closed", state_reason: "not_planned" })
  })
})

describe("accountIdOf", () => {
  it("reads the numeric id behind a login", async () => {
    server.use(http.get(`${API}/users/:login`, () => HttpResponse.json({ id: 4242, login: "x" })))
    expect(await accountIdOf(await client(), "JeremyCoto")).toBe(4242)
  })

  it("answers null for a login that does not exist", async () => {
    server.use(
      http.get(`${API}/users/:login`, () =>
        HttpResponse.json({ message: "Not Found" }, { status: 404 }),
      ),
    )
    expect(await accountIdOf(await client(), "nobody-here")).toBeNull()
  })

  it("passes other failures up so callers fail closed", async () => {
    server.use(
      http.get(`${API}/users/:login`, () =>
        HttpResponse.json({ message: "Forbidden" }, { status: 403 }),
      ),
    )
    await expect(accountIdOf(await client(), "JeremyCoto")).rejects.toThrow()
  })
})

describe("permissionOf", () => {
  it.each([
    [{ permission: "read", role_name: "triage" }, "triage"],
    [{ permission: "write", role_name: "maintain" }, "maintain"],
    [{ permission: "admin" }, "admin"],
    [{ permission: "custom-role", role_name: "custom-role" }, "none"],
  ])("reads %j as %s", async (body, expected) => {
    server.use(http.get(`${R}/collaborators/:user/permission`, () => HttpResponse.json(body)))
    expect(await permissionOf(await client(), REPO, "octocat")).toBe(expected)
  })

  it("treats someone who is not a collaborator as none", async () => {
    server.use(
      http.get(`${R}/collaborators/:user/permission`, () =>
        HttpResponse.json({ message: "Not Found" }, { status: 404 }),
      ),
    )
    expect(await permissionOf(await client(), REPO, "stranger")).toBe("none")
  })

  it("surfaces other failures instead of guessing", async () => {
    server.use(
      http.get(`${R}/collaborators/:user/permission`, () =>
        HttpResponse.json({ message: "Resource not accessible by integration" }, { status: 403 }),
      ),
    )
    await expect(permissionOf(await client(), REPO, "octocat")).rejects.toThrow(
      "Resource not accessible",
    )
  })

  it("orders roles from none to admin", () => {
    expect(hasAtLeast("triage", "triage")).toBe(true)
    expect(hasAtLeast("write", "triage")).toBe(true)
    expect(hasAtLeast("read", "triage")).toBe(false)
    expect(hasAtLeast("none", "read")).toBe(false)
  })
})

describe("labels", () => {
  it("creates only the labels that are missing", async () => {
    const created: unknown[] = []
    server.use(
      http.get(`${R}/labels/:name`, ({ params }) =>
        params.name === "factory"
          ? HttpResponse.json({ name: "factory" })
          : HttpResponse.json({ message: "Not Found" }, { status: 404 }),
      ),
      http.post(`${R}/labels`, async ({ request }) => {
        created.push(await request.json())
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    const names = await ensureLabels(await client(), REPO, [
      { name: "factory", color: "4c8dff", description: "Run the factory" },
      { name: "factory:needs-human", color: "f2555a", description: "Waiting on a person" },
    ])
    expect(names).toEqual(["factory:needs-human"])
    expect(created).toEqual([
      { name: "factory:needs-human", color: "f2555a", description: "Waiting on a person" },
    ])
  })

  it("rethrows a label lookup that fails for another reason", async () => {
    server.use(
      http.get(`${R}/labels/:name`, () =>
        HttpResponse.json({ message: "Forbidden" }, { status: 403 }),
      ),
    )
    await expect(
      ensureLabels(await client(), REPO, [{ name: "factory", color: "000000", description: "" }]),
    ).rejects.toThrow()
  })

  it("removing a label that is already gone is fine", async () => {
    server.use(
      http.delete(`${R}/issues/7/labels/:name`, () =>
        HttpResponse.json({ message: "Not Found" }, { status: 404 }),
      ),
    )
    await expect(removeLabel(await client(), REPO, 7, "factory")).resolves.toBeUndefined()
  })

  it("other failures while removing a label are reported", async () => {
    server.use(
      http.delete(`${R}/issues/7/labels/:name`, () => HttpResponse.json({}, { status: 403 })),
    )
    await expect(removeLabel(await client(), REPO, 7, "factory")).rejects.toThrow()
  })
})

describe("upsertComment", () => {
  function comments(existing: { id: number; body: string }[]) {
    const writes: { method: string; body: unknown }[] = []
    server.use(
      http.get(`${R}/issues/7/comments`, () => HttpResponse.json(existing)),
      http.post(`${R}/issues/7/comments`, async ({ request }) => {
        writes.push({ method: "create", body: await request.json() })
        return HttpResponse.json({ id: 99 }, { status: 201 })
      }),
      http.patch(`${R}/issues/comments/:id`, async ({ request, params }) => {
        writes.push({ method: `update ${String(params.id)}`, body: await request.json() })
        return HttpResponse.json({ id: Number(params.id) })
      }),
    )
    return writes
  }

  it("creates the comment the first time", async () => {
    const writes = comments([{ id: 1, body: "a person's comment" }])
    expect(await upsertComment(await client(), REPO, 7, "intake", "Accepted.")).toEqual({
      id: 99,
      created: true,
    })
    expect(writes).toEqual([
      {
        method: "create",
        body: { body: "<!-- shipyard -->\n<!-- shipyard:intake -->\nAccepted.\n" },
      },
    ])
  })

  it("edits its own comment instead of adding another", async () => {
    const writes = comments([
      { id: 5, body: "<!-- shipyard -->\n<!-- shipyard:intake -->\nOld.\n" },
    ])
    expect(await upsertComment(await client(), REPO, 7, "intake", "New.")).toEqual({
      id: 5,
      created: false,
    })
    expect(writes).toEqual([
      { method: "update 5", body: { body: "<!-- shipyard -->\n<!-- shipyard:intake -->\nNew.\n" } },
    ])
  })

  it("does not write at all when the text is unchanged", async () => {
    const writes = comments([
      { id: 5, body: "<!-- shipyard -->\n<!-- shipyard:intake -->\nSame.\n" },
    ])
    await upsertComment(await client(), REPO, 7, "intake", "Same.")
    expect(writes).toEqual([])
  })
})

describe("pull requests", () => {
  it("returns the open PR for the branch instead of opening a second one", async () => {
    server.use(http.get(`${R}/pulls`, () => HttpResponse.json([pr(12)])))
    const result = await openDraftPullRequest(await client(), REPO, {
      branch: "factory/012-x",
      base: "main",
      title: "x",
      body: "Closes #7",
    })
    expect(result).toMatchObject({ number: 12, created: false, draft: true, headSha: "abc123" })
  })

  it("opens a draft PR when there is none", async () => {
    let sent: unknown
    server.use(
      http.get(`${R}/pulls`, ({ request }) => {
        expect(new URL(request.url).searchParams.get("head")).toBe("acme:factory/012-x")
        return HttpResponse.json([])
      }),
      http.post(`${R}/pulls`, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(pr(13), { status: 201 })
      }),
    )
    const result = await openDraftPullRequest(await client(), REPO, {
      branch: "factory/012-x",
      base: "main",
      title: "x",
      body: "Closes #7",
    })
    expect(result).toMatchObject({ number: 13, created: true })
    expect(sent).toEqual({
      head: "factory/012-x",
      base: "main",
      title: "x",
      body: "Closes #7",
      draft: true,
    })
  })

  it("marks a draft ready through GraphQL, and leaves a ready PR alone", async () => {
    const ids: unknown[] = []
    server.use(
      http.post(API_GRAPHQL, async ({ request }) => {
        const body = (await request.json()) as { variables: { id: string } }
        ids.push(body.variables.id)
        return HttpResponse.json({
          data: { markPullRequestReadyForReview: { clientMutationId: null } },
        })
      }),
    )
    const gh = await client()
    await markReadyForReview(gh, { number: 1, url: "", nodeId: "PR_1", headSha: "a", draft: true })
    await markReadyForReview(gh, { number: 2, url: "", nodeId: "PR_2", headSha: "a", draft: false })
    expect(ids).toEqual(["PR_1"])
  })
})

describe("updateBranch", () => {
  function compare(behind: number) {
    server.use(http.get(`${R}/compare/:basehead`, () => HttpResponse.json({ behind_by: behind })))
  }

  it("leaves an up-to-date branch untouched", async () => {
    compare(0)
    expect(await updateBranch(await client(), REPO, { pr: 4, base: "main", headSha: "abc" })).toBe(
      "up_to_date",
    )
  })

  it("updates a branch that is behind, pinned to the head it expects", async () => {
    compare(2)
    let sent: unknown
    server.use(
      http.put(`${R}/pulls/4/update-branch`, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ message: "Updating pull request branch." }, { status: 202 })
      }),
    )
    expect(await updateBranch(await client(), REPO, { pr: 4, base: "main", headSha: "abc" })).toBe(
      "updated",
    )
    expect(sent).toEqual({ expected_head_sha: "abc" })
  })

  it("reports a conflict when GitHub refuses", async () => {
    compare(2)
    server.use(
      http.put(`${R}/pulls/4/update-branch`, () =>
        HttpResponse.json({ message: "merge conflict" }, { status: 422 }),
      ),
    )
    expect(await updateBranch(await client(), REPO, { pr: 4, base: "main", headSha: "abc" })).toBe(
      "conflict",
    )
  })

  it("rethrows anything else", async () => {
    compare(2)
    server.use(
      http.put(`${R}/pulls/4/update-branch`, () =>
        HttpResponse.json({ message: "nope" }, { status: 403 }),
      ),
    )
    await expect(
      updateBranch(await client(), REPO, { pr: 4, base: "main", headSha: "abc" }),
    ).rejects.toThrow()
  })
})

describe("isBehind", () => {
  it.each([
    [0, false],
    [2, true],
  ])("compares the base with the head (behind by %s)", async (behind, expected) => {
    let basehead = ""
    server.use(
      http.get(`${R}/compare/:basehead`, ({ params }) => {
        basehead = String(params.basehead)
        return HttpResponse.json({ behind_by: behind, ahead_by: 1 })
      }),
    )
    expect(await isBehind(await client(), REPO, { base: "main", headSha: "abc" })).toBe(expected)
    expect(basehead).toBe("main...abc")
  })
})

describe("mergePullRequest", () => {
  it.each([
    [200, { merged: true, sha: "m1" }],
    [405, { merged: false, reason: "not_mergeable" }],
    [409, { merged: false, reason: "head_moved" }],
  ])("maps HTTP %s", async (status, expected) => {
    let sent: unknown
    server.use(
      http.put(`${R}/pulls/4/merge`, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(status === 200 ? { sha: "m1", merged: true } : { message: "no" }, {
          status,
        })
      }),
    )
    expect(
      await mergePullRequest(await client(), REPO, 4, { method: "squash", sha: "abc" }),
    ).toEqual(expected)
    expect(sent).toEqual({ merge_method: "squash", sha: "abc" })
  })

  it("rethrows an unexpected failure", async () => {
    server.use(
      http.put(`${R}/pulls/4/merge`, () => HttpResponse.json({ message: "no" }, { status: 403 })),
    )
    await expect(
      mergePullRequest(await client(), REPO, 4, { method: "merge", sha: "abc" }),
    ).rejects.toThrow()
  })
})

describe("checks, workflows and issues", () => {
  it("publishes a completed check run and caps its text", async () => {
    let sent: { output: { summary: string; text?: string }; [k: string]: unknown } | undefined
    server.use(
      http.post(`${R}/check-runs`, async ({ request }) => {
        sent = (await request.json()) as typeof sent
        return HttpResponse.json({ id: 77 }, { status: 201 })
      }),
    )
    const result = await publishCheckRun(await client(), REPO, {
      name: "shipyard/gate",
      headSha: "abc",
      conclusion: "failure",
      title: "Gate failed",
      summary: "s".repeat(70_000),
      text: "log",
      detailsUrl: "https://shipyard.dev/jobs/x",
      externalId: "job-1",
    })
    expect(result).toEqual({ id: 77 })
    expect(sent).toMatchObject({
      name: "shipyard/gate",
      head_sha: "abc",
      status: "completed",
      conclusion: "failure",
      details_url: "https://shipyard.dev/jobs/x",
      external_id: "job-1",
    })
    expect(sent?.output.summary).toHaveLength(65_535)
    expect(sent?.output.text).toBe("log")
  })

  it("publishes a check run without the optional fields", async () => {
    let sent: Record<string, unknown> | undefined
    server.use(
      http.post(`${R}/check-runs`, async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({ id: 78 }, { status: 201 })
      }),
    )
    await publishCheckRun(await client(), REPO, {
      name: "g",
      headSha: "a",
      conclusion: "success",
      title: "t",
      summary: "s",
    })
    expect(sent).not.toHaveProperty("details_url")
    expect(sent).not.toHaveProperty("external_id")
    expect(sent?.output).toEqual({ title: "t", summary: "s" })
  })

  it("dispatches the workflow with its inputs", async () => {
    let sent: unknown
    server.use(
      http.post(`${R}/actions/workflows/factory.yml/dispatches`, async ({ request }) => {
        sent = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await dispatchWorkflow(await client(), REPO, {
      workflow: "factory.yml",
      ref: "main",
      inputs: { role: "intake" },
    })
    expect(sent).toEqual({ ref: "main", inputs: { role: "intake" } })
  })

  it("creates an issue with its labels", async () => {
    server.use(
      http.post(`${R}/issues`, () =>
        HttpResponse.json(
          { number: 31, html_url: "https://github.com/acme/playground/issues/31" },
          { status: 201 },
        ),
      ),
    )
    expect(
      await createIssue(await client(), REPO, { title: "t", body: "b", labels: ["factory"] }),
    ).toEqual({
      number: 31,
      url: "https://github.com/acme/playground/issues/31",
    })
  })
})

describe("reading issues and PRs", () => {
  it("reads an issue, with an empty body and a deleted author handled", async () => {
    server.use(
      http.get(`${R}/issues/7`, () =>
        HttpResponse.json({
          number: 7,
          title: "Dark mode",
          body: null,
          user: null,
          // GitHub sends label objects; a name can be missing, and old payloads sent strings.
          labels: [{ name: "factory" }, "factory:sim:changes", { name: null }],
        }),
      ),
    )
    expect(await readIssue(await client(), REPO, 7)).toEqual({
      title: "Dark mode",
      body: "",
      author: "ghost",
      labels: ["factory", "factory:sim:changes"],
    })
  })

  it("reads an issue thread with people's comments only, newest last and capped", async () => {
    server.use(
      http.get(`${R}/issues/7`, () =>
        HttpResponse.json({
          number: 7,
          title: "Stats",
          body: "Better stats",
          user: { login: "ana" },
          labels: [],
        }),
      ),
      http.get(`${R}/issues/7/comments`, () =>
        HttpResponse.json([
          {
            body: "<!-- shipyard -->\nIntake needs more detail",
            user: { login: "app", type: "Bot" },
            created_at: "2026-12-16T10:00:00Z",
          },
          {
            body: "From the bot",
            user: { login: "dependabot[bot]", type: "Bot" },
            created_at: "2026-12-16T10:01:00Z",
          },
          {
            body: "A weekly chart, please",
            user: { login: "ana", type: "User" },
            created_at: "2026-12-16T10:02:00Z",
          },
          { body: "x".repeat(5000), user: null, created_at: "2026-12-16T10:03:00Z" },
          { body: null, user: { login: "bo", type: "User" }, created_at: "2026-12-16T10:04:00Z" },
        ]),
      ),
    )
    const thread = await readIssueThread(await client(), REPO, 7, { maxComments: 2, maxChars: 100 })
    expect(thread).toEqual({
      title: "Stats",
      labels: [],
      body: "Better stats",
      author: "ana",
      comments: [
        { author: "ana", body: "A weekly chart, please", createdAt: "2026-12-16T10:02:00Z" },
        { author: "ghost", body: `${"x".repeat(100)}…`, createdAt: "2026-12-16T10:03:00Z" },
      ],
    })
  })

  it("reports whether a PR was merged", async () => {
    server.use(
      http.get(`${R}/pulls/:n`, ({ params }) => HttpResponse.json({ merged: params.n === "4" })),
    )
    const gh = await client()
    expect(await isPullRequestMerged(gh, REPO, 4)).toBe(true)
    expect(await isPullRequestMerged(gh, REPO, 5)).toBe(false)
  })
})
