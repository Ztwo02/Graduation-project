import assert from "node:assert/strict"
import test from "node:test"
import { localCatalog } from "../web/lib/catalog"
import { advise, parseProfile, environmentOptions, activeService } from "../web/lib/provider"
import { makeCoachHandler } from "../web/lib/coach-handler"
import { agentOptions, responseFromOpenAI } from "./helpers/agent"

const parsed = {
  field: "design",
  industry: "culture",
  weeks: 4,
  budget: 0,
  level: null,
  teamSize: 1,
  excluded: ["venue"],
}
test("OpenAI Agents SDK 使用独立的单轮结构化请求，关闭存储与追踪", async () => {
  const requests: {
    url: string
    data: Record<string, any>
    redirect: RequestRedirect | undefined
  }[] = []
  const usage: unknown[] = []
  const options = agentOptions(async (url, init) => {
    const data = JSON.parse(String(init?.body))
    requests.push({ url: String(url), data, redirect: init?.redirect })
    return responseFromOpenAI(parsed)
  })
  options.metrics = (info) => usage.push(info)
  const result = await parseProfile("我学设计，做文博，四周没钱，不能去现场。", options)
  assert.equal(requests.length, 1)
  const { url, data, redirect } = requests[0]
  assert.equal(url, "https://api.openai.com/v1/responses")
  assert.equal(redirect, "error")
  assert.equal(data.store, false)
  assert.equal(data.model, "gpt-5-mini")
  assert.equal(data.max_output_tokens, 1200)
  assert.equal(data.text.format.type, "json_schema")
  assert.equal(data.text.format.name, "extract_constraints")
  assert.equal(data.text.format.strict, true)
  assert.equal(data.text.format.schema.additionalProperties, false)
  assert.equal(data.previous_response_id, undefined)
  assert.equal(data.tools?.length ?? 0, 0)
  assert.deepEqual(result, {
    via: "ai",
    profile: {
      field: "design",
      industry: "culture",
      weeks: 4,
      budget: 0,
      teamSize: 1,
      excluded: ["venue"],
    },
  })
  assert.equal(usage.length, 1)
  assert.match(JSON.stringify(usage), /"input":87,"output":23/)
  assert.doesNotMatch(JSON.stringify(usage), /我学|local-test-value/)
})

test("非法推荐与模型限流不重试，也不转交另一家服务", async () => {
  for (const response of [
    responseFromOpenAI({ items: [{ id: "unknown-id", angle: "scope" }] }),
    Response.json({ error: { message: "busy" } }, { status: 429 }),
  ]) {
    let count = 0
    const opts = agentOptions(async () => {
      count++
      return response
    })
    const result = await advise(localCatalog, { field: "design", weeks: 4 }, opts)
    assert.equal(result.via, "rules")
    assert.equal(result.items.length, 3)
    assert.equal(count, 1)
    assert.equal(result.issue, response.status === 429 ? "limited" : "invalid")
  }
})
test("未指明 OpenAI 的旧同意、错认服务和取消的调用都不会外传", async () => {
  let count = 0
  const opts = agentOptions(async () => {
    count++
    return responseFromOpenAI(parsed)
  })
  const handle = makeCoachHandler(async () => localCatalog, opts)
  const call = (service?: string) =>
    handle(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { origin: "http://localhost", "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "parse",
          text: "我想做设计",
          permitted: true,
          consent: true,
          service,
        }),
      }),
    )
  for (const s of [undefined, "qwen", "other"]) assert.ok(!(await call(s)).ok)
  await parseProfile("取消后不发送", { ...opts, signal: AbortSignal.abort() })
  assert.equal(count, 0)
  assert.equal((await call("openai")).status, 200)
  assert.equal(count, 1)
})

test("部署端只能显式选定一种服务，密钥不能相互借用", () => {
  const env = process.env
  const saved = { ...env }
  try {
    Object.assign(env, {
      ENABLE_AI: "true",
      AI_PROVIDER: "openai",
      OPENAI_API_KEY: "",
      DASHSCOPE_API_KEY: "test-q",
      OPENAI_MODEL: "",
    })
    assert.equal(activeService(), null)
    assert.equal(environmentOptions().key, "")
    env.OPENAI_API_KEY = "test-o"
    assert.equal(activeService(), "openai")
    assert.equal(environmentOptions().key, "test-o")
    env.AI_PROVIDER = "invalid"
    assert.equal(activeService(), null)
    delete env.AI_PROVIDER
    delete env.DASHSCOPE_WORKSPACE_ID
    assert.equal(activeService(), "qwen")
    assert.equal(environmentOptions().key, "test-q")
    env.ENABLE_AI = "false"
    assert.equal(activeService(), null)
  } finally {
    for (const k of [
      "ENABLE_AI",
      "AI_PROVIDER",
      "OPENAI_API_KEY",
      "DASHSCOPE_API_KEY",
      "OPENAI_MODEL",
      "DASHSCOPE_WORKSPACE_ID",
    ]) {
      if (saved[k] === undefined) delete env[k]
      else env[k] = saved[k]
    }
  }
})
