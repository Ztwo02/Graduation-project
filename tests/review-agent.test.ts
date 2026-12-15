import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { makeCoachHandler } from "../web/lib/coach-handler"
import { reviewTrial } from "../web/lib/mentor-agent"
import { validateReview, type ReviewTurn } from "../web/lib/mentoring"
import { outcomeSchema, outcomes } from "../web/lib/notebook"
import { agentOptions, responseFromOpenAI } from "./helpers/agent"

const turn: ReviewTurn = {
  id: "study-room-01",
  focus: 0,
  outcome: "different",
  question: "相邻预约和重叠一分钟该怎么分开测？",
}
const valid = {
  id: turn.id,
  focus: 0,
  reason: "先区分时间精度和座位变化的影响。",
  action: "保持座位不变，按分钟核对时间轴，记下第一处不同。",
  question: "如果只改座位，原来的判断还适用吗？",
}
const d = localCatalog.directions.find((v) => v.id === turn.id)!

test("两种提供方仅收到公开选题、困难与学生另写的提问，一次一轮", async () => {
  const bodies: unknown[] = []
  for (const service of ["openai", "qwen"] as const) {
    for (const outcome of outcomeSchema.options) {
      const answer =
        outcome === "blocked"
          ? { ...valid, action: "在空表里自拟两组时段，标出相邻和重叠的区别。" }
          : valid
      const options = agentOptions(async (_, init) => {
        const body = JSON.parse(String(init?.body))
        const schema = service === "openai" ? body.text.format : body.response_format.json_schema
        assert.equal(schema.name, "review_trial")
        assert.deepEqual(schema.schema.properties.focus.enum, [0])
        if (service === "openai") {
          assert.equal(body.store, false)
          assert.equal(body.tools?.length ?? 0, 0)
        }
        const input =
          service === "openai" ? body.input.at(-1).content : body.messages.at(-1).content
        const text = typeof input === "string" ? input : input[0].text
        const data = JSON.parse(text)
        assert.deepEqual(data, {
          id: turn.id,
          focus: 0,
          topic: d.studio!.choices[0].title,
          task: d.studio!.choices[0].question,
          challenge: outcomes[outcome],
          question: turn.question,
        })
        bodies.push(data)
        return service === "openai"
          ? responseFromOpenAI(answer)
          : Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] })
      })
      const result = await reviewTrial(d, { ...turn, outcome }, { ...options, service })
      assert.deepEqual(result, { via: "ai", counsel: answer }, service)
    }
  }
  assert.equal(bodies.length, 8)
})

test("复盘追问必须限定同一道题，不可添加资源、外部操作或冒充试做结论", () => {
  for (const patch of [
    { id: "returns-01" },
    { focus: 1 },
    { question: "没有追问" },
    { text: "新字段" },
    { action: "现场采集参与者手机号。" },
    { reason: "根据你的记录可以得出该假设成立。" },
    { reason: "项目的成功率有百分之九十。" },
    { question: "你打算找同学做一次访谈吗？" },
    { action: "请前往 https://example.org 查看。" },
    { action: "先购买设备进行下一次试做。" },
  ])
    assert.throws(() => validateReview({ ...valid, ...patch }, turn))
})

test("复盘请求拒绝隐私内容、附加笔记、缺少本次授权、提供方不符及暂停的来源", async () => {
  const copy = structuredClone(localCatalog)
  let calls = 0
  const handler = makeCoachHandler(
    async () => copy,
    agentOptions(async () => {
      calls++
      return responseFromOpenAI(valid)
    }),
  )
  async function post(change: Record<string, unknown> = {}, keys: Record<string, unknown> = {}) {
    return handler(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { Origin: "http://localhost", "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "review",
          service: "openai",
          consent: true,
          permitted: true,
          turn: { ...turn, ...change },
          ...keys,
        }),
      }),
    )
  }
  for (const change of [
    { question: "帮忙编造数据" },
    { question: "学号 2026012345" },
    { question: "sk-test1234567890" },
    { question: "打开 https://example.org" },
    { question: "长".repeat(73) },
    { question: "我叫小青" },
    { project: "A" },
    { question: "联系我 139\u200b12345678" },
    { question: "第一行\u2028另写一行" },
    { subject: "一楼" },
    { criterion: "结果" },
    { material: "私人" },
    { draft: "笔记" },
    { feedback: "导师" },
    { record: {} },
    { outcome: "complete" },
    { focus: 2 },
  ])
    assert.equal((await post(change)).status, 400)
  for (const change of [
    { service: undefined },
    { service: "qwen" },
    { consent: false },
    { permitted: undefined },
    { record: {} },
  ])
    assert.equal((await post({}, change)).ok, false)
  assert.equal((await post({ id: "unknown" })).status, 409)
  assert.equal(calls, 0)
  const reply = await post({ question: "" })
  assert.deepEqual(await reply.json(), { via: "ai", counsel: valid })
  assert.equal(calls, 1)
  copy.works.find((w) => w.id === d.workIds[0])!.status = "paused"
  assert.equal((await post()).status, 409)
  assert.equal(calls, 1)
})

test("缺材料或许可时只允许模拟方案，夹带真实记录要求则退回本地", async () => {
  const request = { ...turn, outcome: "blocked" as const }
  for (const action of [
    "用已有预约记录核对同一座位。",
    "做一张模拟表后请再采集真实预约。",
    "用空表标记时间，请上传对应的原始数据。",
  ]) {
    const invalid = { ...valid, action }
    assert.throws(() => validateReview(invalid, request))
    const reply = await reviewTrial(
      d,
      request,
      agentOptions(async () => responseFromOpenAI(invalid)),
    )
    assert.equal(reply.via, "rules")
  }
  assert.doesNotThrow(() =>
    validateReview({ ...valid, action: "用空白表格演练两种交接时间，注明只作模拟。" }, request),
  )
})
