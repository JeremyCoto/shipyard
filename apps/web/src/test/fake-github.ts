import { generateKeyPairSync } from "node:crypto"
import { createGitHubApp, type GitHubApp } from "@shipyard/github"
import { http, HttpResponse, type HttpHandler } from "msw"

const API = "https://api.github.com"

export interface FakeComment {
  id: number
  issue: number
  body: string
  /** A person's login; comments without one were written by the factory's app. */
  author?: string
}

export interface FakePull {
  number: number
  head: string
  base: string
  sha: string
  draft: boolean
  state: "open" | "closed"
  merged: boolean
}

/**
 * An in-memory GitHub for one repository, served through MSW: enough of the REST and GraphQL API
 * for the factory's effects, with every call recorded so tests can assert what GitHub saw.
 */
export class FakeGitHub {
  readonly owner: string
  readonly repo: string
  readonly repoId = 9001
  readonly installationId = 77
  permissions = new Map<string, string>()
  configJson: string | null = null
  labels = new Set<string>()
  issueLabels = new Map<number, Set<string>>()
  comments: FakeComment[] = []
  /** Issue text served by GET /issues/:n; any other issue reads as a short default. */
  issues = new Map<number, { title: string; body: string; author: string }>()
  pulls: FakePull[] = []
  dispatches: Record<string, string>[] = []
  checkRuns: { headSha: string; conclusion: string; title: string }[] = []
  merges: { pr: number; sha: string }[] = []
  behindBy = 0
  updateBranchStatus = 202
  failNext = new Map<string, number>()
  /** Issues the app opened through POST /issues, by number. */
  created = new Map<number, { title: string; body: string }>()
  closed = new Set<number>()
  private nextIssue = 100
  private nextId = 1

  constructor(owner = "acme", repo = "playground") {
    this.owner = owner
    this.repo = repo
  }

  get base(): string {
    return `${API}/repos/${this.owner}/${this.repo}`
  }

  commentsOn(issue: number): FakeComment[] {
    return this.comments.filter((c) => c.issue === issue)
  }

  labelsOn(issue: number): string[] {
    return [...(this.issueLabels.get(issue) ?? [])]
  }

  /** Fails the next `times` calls of a handler with a 502, to exercise retries. */
  failing(name: string, times = 1): void {
    this.failNext.set(name, times)
  }

  private trip(name: string): Response | null {
    const left = this.failNext.get(name) ?? 0
    if (left <= 0) return null
    this.failNext.set(name, left - 1)
    return HttpResponse.json({ message: "Bad gateway" }, { status: 502 })
  }

  private pullJson(pr: FakePull) {
    return {
      number: pr.number,
      html_url: `https://github.com/${this.owner}/${this.repo}/pull/${String(pr.number)}`,
      node_id: `PR_${String(pr.number)}`,
      head: { sha: pr.sha, ref: pr.head },
      draft: pr.draft,
      state: pr.state,
      merged: pr.merged,
    }
  }

  handlers(): HttpHandler[] {
    const B = this.base
    return [
      http.post(`${API}/app/installations/:id/access_tokens`, () =>
        HttpResponse.json(
          {
            token: "ghs_fake",
            expires_at: new Date(Date.now() + 3_600_000).toISOString(),
            permissions: {},
          },
          { status: 201 },
        ),
      ),
      http.get(`${API}/repos/${this.owner}/${this.repo}`, () =>
        HttpResponse.json({
          id: this.repoId,
          name: this.repo,
          owner: { login: this.owner },
          default_branch: "main",
        }),
      ),
      http.get(`${B}/collaborators/:user/permission`, ({ params }) => {
        const role = this.permissions.get(String(params.user))
        if (!role) return HttpResponse.json({ message: "Not Found" }, { status: 404 })
        return HttpResponse.json({ permission: role, role_name: role })
      }),
      http.get(`${B}/contents/factory/config.json`, () =>
        this.configJson === null
          ? HttpResponse.json({ message: "Not Found" }, { status: 404 })
          : HttpResponse.json({
              type: "file",
              encoding: "base64",
              content: Buffer.from(this.configJson).toString("base64"),
            }),
      ),
      http.get(`${B}/labels/:name`, ({ params }) =>
        this.labels.has(decodeURIComponent(String(params.name)))
          ? HttpResponse.json({ name: params.name })
          : HttpResponse.json({ message: "Not Found" }, { status: 404 }),
      ),
      http.post(`${B}/labels`, async ({ request }) => {
        const body = (await request.json()) as { name: string }
        this.labels.add(body.name)
        return HttpResponse.json(body, { status: 201 })
      }),
      http.post(`${B}/issues`, async ({ request }) => {
        const tripped = this.trip("create_issue")
        if (tripped) return tripped
        const body = (await request.json()) as { title: string; body: string }
        const number = this.nextIssue++
        this.created.set(number, { title: body.title, body: body.body })
        this.issues.set(number, { title: body.title, body: body.body, author: "app[bot]" })
        return HttpResponse.json(
          {
            number,
            html_url: `https://github.com/${this.owner}/${this.repo}/issues/${String(number)}`,
          },
          { status: 201 },
        )
      }),
      http.patch(`${B}/issues/:n`, async ({ params, request }) => {
        const body = (await request.json()) as { state?: string }
        if (body.state === "closed") this.closed.add(Number(params.n))
        return HttpResponse.json({ number: Number(params.n) })
      }),
      http.post(`${B}/issues/:n/labels`, async ({ params, request }) => {
        const tripped = this.trip("label")
        if (tripped) return tripped
        const issue = Number(params.n)
        const body = (await request.json()) as { labels: string[] }
        const set = this.issueLabels.get(issue) ?? new Set<string>()
        for (const l of body.labels) set.add(l)
        this.issueLabels.set(issue, set)
        return HttpResponse.json([...set].map((name) => ({ name })))
      }),
      http.delete(`${B}/issues/:n/labels/:name`, ({ params }) => {
        const set = this.issueLabels.get(Number(params.n))
        const name = decodeURIComponent(String(params.name))
        if (!set?.has(name))
          return HttpResponse.json({ message: "Label does not exist" }, { status: 404 })
        set.delete(name)
        return HttpResponse.json([])
      }),
      http.get(`${B}/issues/:n/comments`, ({ params }) =>
        HttpResponse.json(
          this.commentsOn(Number(params.n)).map((c) => ({
            id: c.id,
            body: c.body,
            created_at: "2026-12-16T10:00:00Z",
            user: c.author ? { login: c.author, type: "User" } : { login: "app[bot]", type: "Bot" },
          })),
        ),
      ),
      http.get(`${B}/issues/:n`, ({ params }) => {
        const n = Number(params.n)
        const issue = this.issues.get(n) ?? {
          title: `Issue ${String(n)}`,
          body: "",
          author: "octocat",
        }
        return HttpResponse.json({
          number: n,
          title: issue.title,
          body: issue.body,
          labels: this.labelsOn(n).map((name) => ({ name })),
          user: { login: issue.author },
        })
      }),
      http.post(`${B}/issues/:n/comments`, async ({ params, request }) => {
        const tripped = this.trip("comment")
        if (tripped) return tripped
        const body = (await request.json()) as { body: string }
        const comment = { id: this.nextId++, issue: Number(params.n), body: body.body }
        this.comments.push(comment)
        return HttpResponse.json(comment, { status: 201 })
      }),
      http.patch(`${B}/issues/comments/:id`, async ({ params, request }) => {
        const body = (await request.json()) as { body: string }
        const comment = this.comments.find((c) => c.id === Number(params.id))
        if (comment) comment.body = body.body
        return HttpResponse.json(comment)
      }),
      http.post(`${B}/actions/workflows/:wf/dispatches`, async ({ request }) => {
        const tripped = this.trip("dispatch")
        if (tripped) return tripped
        const body = (await request.json()) as { ref: string; inputs: Record<string, string> }
        this.dispatches.push({ ...body.inputs, ref: body.ref })
        return new HttpResponse(null, { status: 204 })
      }),
      http.get(`${B}/pulls`, ({ request }) => {
        const head = new URL(request.url).searchParams.get("head") ?? ""
        const branch = head.split(":")[1]
        const open = this.pulls.filter((p) => p.state === "open" && p.head === branch)
        return HttpResponse.json(open.map((p) => this.pullJson(p)))
      }),
      http.post(`${B}/pulls`, async ({ request }) => {
        const body = (await request.json()) as { head: string; base: string; draft?: boolean }
        const pr: FakePull = {
          number: 100 + this.pulls.length,
          head: body.head,
          base: body.base,
          sha: "a".repeat(40),
          draft: body.draft ?? false,
          state: "open",
          merged: false,
        }
        this.pulls.push(pr)
        return HttpResponse.json(this.pullJson(pr), { status: 201 })
      }),
      http.get(`${B}/pulls/:n`, ({ params }) => {
        const pr = this.pulls.find((p) => p.number === Number(params.n))
        return pr
          ? HttpResponse.json(this.pullJson(pr))
          : HttpResponse.json({ message: "Not Found" }, { status: 404 })
      }),
      http.post(`${API}/graphql`, async ({ request }) => {
        const body = (await request.json()) as { variables: { id: string } }
        const pr = this.pulls.find((p) => `PR_${String(p.number)}` === body.variables.id)
        if (pr) pr.draft = false
        return HttpResponse.json({
          data: { markPullRequestReadyForReview: { clientMutationId: null } },
        })
      }),
      http.get(`${B}/compare/:basehead`, () =>
        HttpResponse.json({ behind_by: this.behindBy, ahead_by: 1 }),
      ),
      http.put(`${B}/pulls/:n/update-branch`, () =>
        this.updateBranchStatus === 202
          ? HttpResponse.json({ message: "Updating pull request branch." }, { status: 202 })
          : HttpResponse.json({ message: "merge conflict" }, { status: this.updateBranchStatus }),
      ),
      http.put(`${B}/pulls/:n/merge`, async ({ params, request }) => {
        const body = (await request.json()) as { sha: string }
        const pr = this.pulls.find((p) => p.number === Number(params.n))
        if (!pr) return HttpResponse.json({ message: "Not Found" }, { status: 404 })
        // Like GitHub: a draft pull request cannot be merged.
        if (pr.draft)
          return HttpResponse.json({ message: "Pull Request is still a draft" }, { status: 405 })
        if (pr.sha !== body.sha)
          return HttpResponse.json({ message: "Head branch was modified" }, { status: 409 })
        if (this.behindBy > 0)
          return HttpResponse.json({ message: "Head branch is out of date" }, { status: 405 })
        pr.merged = true
        pr.state = "closed"
        this.merges.push({ pr: pr.number, sha: body.sha })
        return HttpResponse.json({ sha: "f".repeat(40), merged: true })
      }),
      http.post(`${B}/check-runs`, async ({ request }) => {
        const body = (await request.json()) as {
          head_sha: string
          conclusion: string
          output: { title: string }
        }
        this.checkRuns.push({
          headSha: body.head_sha,
          conclusion: body.conclusion,
          title: body.output.title,
        })
        return HttpResponse.json({ id: this.nextId++ }, { status: 201 })
      }),
    ]
  }
}

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 })

/** A real App client (retries, throttling, token cache) pointed at the fake. */
export function fakeApp(): GitHubApp {
  const noop = (): undefined => undefined
  return createGitHubApp({
    appId: 1,
    privateKey: privateKey.export({ type: "pkcs1", format: "pem" }).toString(),
    log: { debug: noop, info: noop, warn: noop, error: noop },
    retryAfterBaseMs: 1,
    retries: 1,
    throttle: false,
  })
}
