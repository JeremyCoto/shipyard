import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { budgetFor, claudeArgs, claudeClient, parseClaudeOutput, toolsFor } from "../clients/claude"
import { chooseClient, main } from "../cli"
import { controlPlane, requestOidcToken, RunnerHttpError, type Fetch } from "../http"
import { makeContext, makeEnv, RUN_ID, scriptedExec } from "./helpers"

const urlOf = (input: string | URL | Request) =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url

function fetchFrom(responses: (Response | Error)[]) {
  const seen: { url: string; init: RequestInit | undefined }[] = []
  const fetcher: Fetch = (input, init) => {
    seen.push({ url: urlOf(input), init })
    const next = responses.shift()
    if (!next) throw new Error("no more responses")
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next)
  }
  return { seen, fetcher }
}

const json = (body: unknown, status = 200) => Response.json(body, { status })

describe("OIDC token", () => {
  it("asks Actions for a token with the control plane's audience, retrying a 503", async () => {
    const { seen, fetcher } = fetchFrom([new Response("", { status: 503 }), json({ value: "jwt" })])
    expect(await requestOidcToken(makeEnv(), fetcher, 0)).toBe("jwt")
    expect(seen[1]?.url).toBe("https://actions.test/token?x=1&audience=shipyard")
    expect(seen[1]?.init?.headers).toEqual({ authorization: "Bearer request-token" })
  })

  it("explains a missing permission and a bad answer", async () => {
    const env = makeEnv({ ACTIONS_ID_TOKEN_REQUEST_URL: undefined })
    await expect(requestOidcToken(env, fetchFrom([]).fetcher, 0)).rejects.toThrow(/id-token: write/)
    await expect(
      requestOidcToken(makeEnv(), fetchFrom([json({}, 403)]).fetcher, 0),
    ).rejects.toThrow(/HTTP 403/)
    await expect(requestOidcToken(makeEnv(), fetchFrom([json({})]).fetcher, 0)).rejects.toThrow(
      /no token/,
    )
  })
})

describe("control plane client", () => {
  it("retries network errors and 5xx, then returns the body", async () => {
    const { seen, fetcher } = fetchFrom([new Error("reset"), json({}, 502), json({ ok: 1 })])
    const api = controlPlane(makeEnv(), "jwt", fetcher, 0)
    expect(await api.post("/api/x", { a: 1 })).toEqual({ ok: 1 })
    expect(seen).toHaveLength(3)
    expect(seen[2]?.init).toMatchObject({
      method: "POST",
      body: '{"a":1}',
      headers: { authorization: "Bearer jwt", "content-type": "application/json" },
    })
  })

  it("does not retry a 4xx and reports the server's code", async () => {
    const { seen, fetcher } = fetchFrom([
      json({ error: { code: "run_finished", message: "done" } }, 409),
    ])
    const error = await controlPlane(makeEnv(), "jwt", fetcher, 0)
      .get("/api/y")
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(RunnerHttpError)
    expect(error).toMatchObject({ status: 409, code: "run_finished", message: "GET /api/y: done" })
    expect(seen).toHaveLength(1)
  })

  it("gives up after the last attempt", async () => {
    const errors = Array.from({ length: 4 }, () => new Error("down"))
    await expect(
      controlPlane(makeEnv(), "t", fetchFrom(errors).fetcher, 0).get("/z"),
    ).rejects.toThrow("down")
    const fives = Array.from({ length: 4 }, () => new Response("oops", { status: 500 }))
    await expect(
      controlPlane(makeEnv(), "t", fetchFrom(fives).fetcher, 0).get("/z"),
    ).rejects.toThrow("GET /z: HTTP 500")
  })
})

describe("Claude Code client", () => {
  it("passes the prompt first and limits each role to its tools", () => {
    const intake = claudeArgs(
      {
        context: makeContext(),
        systemPrompt: "rules",
        userPrompt: "do it",
        cwd: ".",
        timeoutMs: 1,
      },
      1,
    )
    expect(intake[0]).toBe("do it")
    expect(intake).toEqual(
      expect.arrayContaining([
        "--print",
        "--bare",
        "--permission-mode",
        "dontAsk",
        "--model",
        "claude-opus-5-5",
      ]),
    )
    expect(intake[intake.indexOf("--tools") + 1]).toBe("Read,Grep,Glob")
    expect(intake).not.toContain("--allowedTools")
    expect(intake[intake.indexOf("--max-budget-usd") + 1]).toBe("1.00")
    expect(toolsFor("reviewer_security").allowed).toContain("Bash(git diff *)")
    expect(toolsFor("builder").allowed).not.toContain("Bash(git add -A)")
    expect(() => toolsFor("gate")).toThrow(/not an agent role/)
    expect(() =>
      claudeArgs(
        {
          context: makeContext({ model: null }),
          systemPrompt: "",
          userPrompt: "",
          cwd: ".",
          timeoutMs: 1,
        },
        1,
      ),
    ).toThrow(/no model/)
  })

  it("reads the result, cost and usage, and refuses an unfinished run", () => {
    const ok = JSON.stringify({
      result: "DECISION: ACCEPT",
      total_cost_usd: 0.0123,
      duration_ms: 4200,
      usage: {
        input_tokens: 10,
        output_tokens: 20,
        cache_read_input_tokens: 3,
        cache_creation_input_tokens: 4,
      },
    })
    expect(parseClaudeOutput(ok, 0)).toEqual({
      artifact: "DECISION: ACCEPT",
      costUsd: 0.0123,
      durationMs: 4200,
      usage: { inputTokens: 10, outputTokens: 20, cacheReadTokens: 3, cacheWriteTokens: 4 },
    })
    expect(parseClaudeOutput(JSON.stringify({ result: "x" }), 0)).toMatchObject({
      costUsd: 0,
      durationMs: 0,
    })
    expect(() => parseClaudeOutput("not json", 1)).toThrow(/no JSON result \(exit 1\)/)
    expect(() => parseClaudeOutput(JSON.stringify({ result: 5 }), 0)).toThrow(/unexpected/)
    expect(() =>
      parseClaudeOutput(JSON.stringify({ is_error: true, subtype: "error_max_budget_usd" }), 1),
    ).toThrow(/error_max_budget_usd/)
    expect(() => parseClaudeOutput(JSON.stringify({}), 2)).toThrow(/exit 2/)
  })

  it("runs the CLI in the job's checkout", async () => {
    const { calls, run } = scriptedExec(() => ({ stdout: JSON.stringify({ result: "A" }) }))
    const context = makeContext()
    const task = { systemPrompt: "s", userPrompt: "u", cwd: "/repo", timeoutMs: 1 }
    const withShare = { ...context, run: { ...context.run, budgetUsd: 0.4 } }
    const result = await claudeClient(run).run({ ...task, context: withShare })
    expect(result.artifact).toBe("A")
    expect(calls[0]).toMatchObject({ command: "claude", cwd: "/repo" })
    // The control plane's share of the caps is the run's budget.
    const args = calls[0]?.args ?? []
    expect(args[args.indexOf("--max-budget-usd") + 1]).toBe("0.40")
  })

  it("keeps each run within its share of the caps and never calls a model with none left", async () => {
    const context = makeContext()
    const task = { context, systemPrompt: "s", userPrompt: "u", cwd: "/repo", timeoutMs: 1 }
    const share = (budgetUsd: number) => ({
      ...task,
      context: { ...context, run: { ...context.run, budgetUsd } },
    })
    // An older control plane sends no share: the per-run ceiling applies.
    expect(budgetFor(task)).toBe(1)
    expect(budgetFor(share(5))).toBe(1)
    expect(budgetFor(share(0.25))).toBe(0.25)
    expect(() => budgetFor(share(0))).toThrow(/No budget is left/)
    const { calls, run } = scriptedExec(() => ({ stdout: JSON.stringify({ result: "A" }) }))
    await expect(claudeClient(run).run(share(0.004))).rejects.toThrow(/No budget is left/)
    expect(calls).toHaveLength(0)
  })

  it("is chosen only when the environment asks for it", () => {
    const { run } = scriptedExec()
    expect(chooseClient(makeEnv(), run).name).toBe("fake")
    expect(chooseClient(makeEnv({ SHIPYARD_MODEL_CLIENT: "claude" }), run).name).toBe("claude")
  })
})

describe("the CLI, end to end", () => {
  async function workspace() {
    const root = await mkdtemp(join(tmpdir(), "runner-cli-"))
    await mkdir(join(root, ".shipyard/base/.factory/agents"), { recursive: true })
    await writeFile(join(root, ".shipyard/base/.factory/agents/intake.md"), "You are intake.")
    return root
  }

  function server(context: unknown) {
    const posts: { url: string; body: unknown }[] = []
    const fetcher: Fetch = (input, init) => {
      const url = urlOf(input)
      if (url.startsWith("https://actions.test")) return Promise.resolve(json({ value: "jwt" }))
      if (init?.method === "POST") {
        posts.push({
          url,
          body: JSON.parse(typeof init.body === "string" ? init.body : "null") as unknown,
        })
        return Promise.resolve(json({ outcome: "advanced" }))
      }
      return Promise.resolve(json(context))
    }
    return { posts, fetcher }
  }

  const io = (root: string, fetcher: Fetch, run = scriptedExec().run) => {
    const lines: string[] = []
    const env = Object.fromEntries(
      Object.entries(
        makeEnv({
          SHIPYARD_BASE_DIR: join(root, ".shipyard/base"),
          SHIPYARD_WORK_DIR: join(root, ".shipyard"),
        }),
      ),
    )
    return { lines, io: { env, fetch: fetcher, run, cwd: root, log: (l: string) => lines.push(l) } }
  }

  it("starts, reads the context, runs intake and reports a valid artifact", async () => {
    const root = await workspace()
    const { posts, fetcher } = server(makeContext())
    const { lines, io: cli } = io(root, fetcher)
    expect(await main(["start"], cli)).toBe(0)
    expect(await main(["context"], cli)).toBe(0)
    expect(await readFile(join(root, ".shipyard/job/issue.md"), "utf8")).toContain(
      "> Show weekly focus stats",
    )
    expect(await main(["agent"], cli)).toBe(0)
    expect(await main(["complete"], cli)).toBe(0)
    expect(posts[0]?.url).toBe(`https://shipyard.test/api/runner/agent-runs/${RUN_ID}/start`)
    expect(posts[1]?.body).toMatchObject({
      status: "succeeded",
      costUsd: 0,
      client: "fake",
      artifact: expect.stringContaining("DECISION: ACCEPT") as string,
    })
    expect(lines).toContain("Model client: fake")
  })

  it("reports a broken artifact as a failure with the parser's reason", async () => {
    const root = await workspace()
    const { posts, fetcher } = server(makeContext())
    const { io: cli } = io(root, fetcher)
    await main(["context"], cli)
    await mkdir(join(root, ".shipyard/out"), { recursive: true })
    await writeFile(join(root, ".shipyard/out/artifact.md"), "DECISION: MAYBE\n")
    await writeFile(
      join(root, ".shipyard/out/result.json"),
      JSON.stringify({
        status: "succeeded",
        costUsd: 0.2,
        usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 },
        durationMs: 5,
      }),
    )
    await main(["complete"], cli)
    expect(posts[0]?.body).toMatchObject({
      status: "failed",
      costUsd: 0.2,
      error: expect.stringMatching(/^The intake artifact broke its contract: intake:/) as string,
    })
  })

  it("reports a failed step, and a run that produced nothing", async () => {
    const root = await workspace()
    const { posts, fetcher } = server(makeContext())
    const { io: cli } = io(root, fetcher)
    await main(["fail", "checkout", "failed"], cli)
    expect(posts[0]?.body).toEqual({ status: "failed", error: "checkout failed", client: "fake" })
    await main(["complete"], cli)
    expect(posts[1]?.body).toEqual({
      status: "failed",
      error: "The run ended before it produced an artifact",
      client: "fake",
    })
  })

  const SHA = "5ab9cce24525bddb2af2ab8bf263808806e6d809"
  const gitAnswers = (changed: string, checksOutput = "Test Files 4 passed\n", code = 0) =>
    scriptedExec((call) => {
      if (call.args[0] === "rev-parse") return { stdout: `${SHA}\n` }
      if (call.args[0] === "diff") return { stdout: changed }
      if (call.command === "bash") return { stdout: checksOutput, code }
      return {}
    })

  it("runs the base branch's checks, then judges them from trusted code", async () => {
    const root = await workspace()
    const ctx = makeContext({ role: "gate", kind: "checks", model: null })
    const { posts, fetcher } = server(ctx)
    const { calls, run } = gitAnswers("src/a.ts\n")
    const { io: cli } = io(root, fetcher, run)
    await main(["context"], cli)
    await main(["checks"], cli)
    const bash = calls.find((c) => c.command === "bash")
    expect(bash?.args).toEqual([
      "-c",
      'bash "$0" 2>&1',
      join(root, ".shipyard/base/factory/checks.sh"),
    ])
    // The checks step runs no git: only the verdict reads the commit and the diff.
    expect(calls.filter((c) => c.command === "git")).toHaveLength(0)
    await main(["verdict"], cli)
    await main(["complete"], cli)
    expect(calls.find((c) => c.args[0] === "diff")?.args).toEqual([
      "diff",
      "--name-only",
      "origin/main...HEAD",
    ])
    expect(posts[0]?.body).toMatchObject({
      status: "succeeded",
      headSha: SHA,
      artifact: expect.stringContaining("GATE: PASS") as string,
    })
  })

  it("fails the gate for a protected change even when the checks passed", async () => {
    const root = await workspace()
    const { posts, fetcher } = server(makeContext({ role: "gate", kind: "checks", model: null }))
    const { io: cli } = io(root, fetcher, gitAnswers("src/a.ts\nfactory/checks.sh\n").run)
    await main(["context"], cli)
    await main(["checks"], cli)
    await main(["verdict"], cli)
    await main(["complete"], cli)
    const artifact = (posts[0]?.body as { artifact: string }).artifact
    expect(artifact).toContain("GATE: FAIL")
    expect(artifact).toContain("- `factory/checks.sh`")
  })

  it("reports failing checks as a FAIL with the log, not as a broken run", async () => {
    const root = await workspace()
    const { posts, fetcher } = server(makeContext({ role: "gate", kind: "checks", model: null }))
    const { io: cli } = io(root, fetcher, gitAnswers("src/a.ts\n", "1 test failed\n", 1).run)
    await main(["context"], cli)
    await main(["checks"], cli)
    await main(["verdict"], cli)
    await main(["complete"], cli)
    expect(posts[0]?.body).toMatchObject({ status: "succeeded" })
    const artifact = (posts[0]?.body as { artifact: string }).artifact
    expect(artifact).toContain("checks.sh failed with exit 1")
    expect(artifact).toContain("1 test failed")
  })

  it("refuses a missing or malformed checks result", async () => {
    const root = await workspace()
    const { fetcher } = server(makeContext({ role: "gate", kind: "checks", model: null }))
    const { io: cli } = io(root, fetcher, gitAnswers("").run)
    await main(["context"], cli)
    await expect(main(["verdict"], cli)).rejects.toThrow("left no result")
    await mkdir(join(root, ".shipyard/out"), { recursive: true })
    await writeFile(join(root, ".shipyard/out/checks.json"), JSON.stringify({ exitCode: "0" }))
    await expect(main(["verdict"], cli)).rejects.toThrow("malformed result")
  })

  it("never asks for a token in the steps that run code", async () => {
    const root = await workspace()
    const { fetcher } = server(makeContext())
    const { io: cli } = io(root, fetcher)
    await main(["context"], cli)
    const asked: string[] = []
    const watching: Fetch = (input, init) => {
      asked.push(urlOf(input))
      return fetcher(input, init)
    }
    await main(["agent"], { ...cli, fetch: watching })
    await main(["checks"], { ...cli, fetch: watching })
    expect(asked).toEqual([])
  })

  it("prints usage for an unknown command", async () => {
    const { lines, io: cli } = io("/nowhere", fetchFrom([]).fetcher)
    expect(await main(["deploy"], cli)).toBe(2)
    expect(lines[0]).toMatch(/^usage: runner.mjs <start\|context/)
  })
})
