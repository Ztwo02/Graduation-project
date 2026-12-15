import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { makeCoachHandler } from "../web/lib/coach-handler"
import { agentOptions, responseFromOpenAI } from "./helpers/agent"
import { consult } from "../web/lib/mentor-agent"
import { shortlist, validateCounsel, type Turn } from "../web/lib/mentoring"
import { fromMessage } from "../web/lib/planner"

const profile = fromMessage("学设计，文物折页，四周，没法到现场，我会排版", "xiangbo-02")
const choose: Turn = { stage: "select", profile }
const refine: Turn = {
  stage: "refine",
  profile,
  id: "xiangbo-02",
  subject: "青花瓷碗",
  answer: "我不确定翻到第二面能否看见问题对应的图",
  focus: 1,
}
const guide = {
  id: "xiangbo-02",
  focus: 0,
  reason: "你会安排版式，可以用两张草图检查局部和题目的位置。",
  question: "你手头哪一件器物的两个局部最容易混淆？",
  action: "先画六格并剪一块遮片，只露出相邻两格，圈出配图被挡住的位置。",
}
test("两轮都走真实 Agents SDK，第二轮只允许已选方向，提供学生确认的必要输入", async () => {
  const calls: Record<string, any>[] = []
  const opts = agentOptions(async (_, init) => {
    const obj = JSON.parse(String(init?.body))
    calls.push(obj)
    return responseFromOpenAI({
      ...guide,
      question: calls.length === 2 ? "你想保留哪一处局部与问题同时出现？" : guide.question,
    })
  })
  for (const turn of [choose, refine]) {
    const result = await consult(localCatalog, turn, opts)
    assert.equal(result.via, "ai")
    if (result.via === "ai") assert.equal(result.counsel.id, guide.id)
  }
  assert.equal(calls.length, 2)
  assert.deepEqual(
    calls.map((x) => x.text.format.name),
    ["mentor_focus", "refine_project"],
  )
  assert.doesNotMatch(JSON.stringify(calls[0]), /青花瓷碗|不确定翻到/)
  assert.match(JSON.stringify(calls[1]), /不确定翻到/)
  assert.deepEqual(calls[1].text.format.schema.properties.id.enum, ["xiangbo-02"])
  assert.doesNotMatch(
    JSON.stringify(calls),
    /previous_response_id|web_search|drafts|saved|https?:|\.pdf/,
  )
})
test("拒绝外链、未授予的资源、代写、虚构结论和未知方向，不能污染行动计划", async () => {
  const pool = shortlist(localCatalog, refine)
  for (const patch of [
    { id: "coffee-01" },
    { action: "请去现场找同学访谈并记录结果。" },
    { question: "没有提出任何问题" },
    { reason: "研究表明效果可靠。" },
    { action: "请点击 https://example.org 获取源码。" },
    { question: "提供手机号 13333333333？" },
    { action: "先购买一份模板。" },
    { tag: "Action" },
    { action: "把结论写成通过率高达百分之百。" },
    { reason: "<b>内容</b>" },
    { focus: 3 },
  ])
    assert.throws(() => validateCounsel({ ...guide, ...patch }, pool, refine))
  const result = await consult(
    localCatalog,
    choose,
    agentOptions(async () => responseFromOpenAI({ ...guide, id: "coffee-01" })),
  )
  assert.deepEqual(result, { via: "rules", issue: "invalid" })
})
test("拒绝未授权、超限及额外个人记录；没有可行方向和撤回来源时不请求模型", async () => {
  let requests = 0
  const data = structuredClone(localCatalog)
  const handler = makeCoachHandler(
    async () => data,
    agentOptions(async () => {
      requests++
      return responseFromOpenAI(guide)
    }),
  )
  const post = async (turn: unknown, changes: Record<string, unknown> = {}) =>
    handler(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { Origin: "http://localhost", "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "mentor",
          turn,
          consent: true,
          service: "openai",
          permitted: true,
          ...changes,
        }),
      }),
    )
  for (const result of [
    await post(refine, { consent: false }),
    await post(refine, { permitted: false }),
    await post(refine, { draft: "不能发" }),
    await post({ ...refine, answer: "帮我代写论文" }),
    await post({ ...refine, subject: "我叫张同学" }),
    await post({ ...refine, notes: "私密资料" }),
    await post({
      ...choose,
      profile: { ...profile, conditions: { ...profile.conditions, interest: "微信号vxname" } },
    }),
  ])
    assert.equal(result.ok, false)
  assert.equal(
    (await (await post({ stage: "select", profile: fromMessage("只剩一周") })).json()).via,
    "rules",
  )
  data.works.find((w) => w.id === "xiangbo")!.status = "paused"
  assert.equal((await post(choose)).status, 409)
  assert.equal(requests, 0)
})
test("千问能够使用同一个追问契约，停用后走本地且不尝试 OpenAI", async () => {
  const opts = agentOptions(async (url, request) => {
    assert.match(String(url), /dashscope\.aliyuncs\.com/)
    assert.equal(
      JSON.parse(String(request?.body)).response_format.json_schema.name,
      "refine_project",
    )
    return Response.json({ choices: [{ message: { content: JSON.stringify(guide) } }] })
  })
  opts.service = "qwen"
  assert.deepEqual(await consult(localCatalog, refine, opts), { via: "ai", counsel: guide })
  assert.deepEqual(await consult(localCatalog, refine, { ...opts, key: "" }), {
    via: "rules",
    issue: "disabled",
  })
})
