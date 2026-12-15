import assert from "node:assert/strict"
import test from "node:test"
import { localCatalog } from "../web/lib/catalog"
import { candidateDirections, matchDirections, gapReport } from "../web/lib/match"
import { extractLocal, mergeInput, sensitive, refusal } from "../web/lib/coach"
import { validatedRank, selectedSchema, suggestions, readFeed } from "../web/lib/selection"
import {
  createQuota,
  advise,
  parseProfile,
  type ModelOptions,
  beijingEndpoint,
} from "../web/lib/provider"
import { makeCoachHandler } from "../web/lib/coach-handler"

test("本地对话识别中文数字、零预算、人数与明确排除项", () => {
  const c = extractLocal(
    "我是计算机专业，想做校园活动地图，6 周，一个人，预算为零，不做问卷，没设备",
  )
  assert.equal(c.field, "software")
  assert.equal(c.industry, "campus")
  assert.equal(c.weeks, 6)
  assert.equal(c.teamSize, 1)
  assert.equal(c.budget, 0)
  assert.deepEqual(new Set(c.excluded), new Set(["people", "device"]))
  assert.equal(extractLocal("只有一周").weeks, 1)
  assert.equal(extractLocal("两个月，经管专业，没钱，研究旅游").weeks, 8)
  assert.equal(extractLocal("三位同学，大概十二周，预算30元").weeks, 12)
  assert.equal(extractLocal("四周半，100 元").budget, 100)
  assert.equal(extractLocal("我在大四，毕业设计还没想好").field, undefined)
  assert.equal(extractLocal("我是计算机，不想做设计，文旅行业").field, "software")
  assert.equal(extractLocal("没有企业数据，不能去现场").excluded?.length, 2)
  assert.equal(extractLocal("六周，进阶，零基础").level, 1)
})
test("对话追问保留上轮限制，模型不能扩大明确的时间与经费", () => {
  const base = extractLocal("学设计，预算为零，8周，无法访谈")
  const changed = mergeInput(base, "改成四周，没有硬件", { weeks: 16, budget: 300, excluded: [] })
  assert.equal(changed.weeks, 4)
  assert.equal(changed.field, "design")
  assert.equal(changed.budget, 0)
  assert.deepEqual(new Set(changed.excluded), new Set(["people", "device"]))
  assert.ok(sensitive("王同学的电话是13812345678"))
  assert.ok(sensitive("请联系我 test@example.org"))
  assert.ok(refusal("帮我代写整篇论文"))
  assert.ok(refusal("编造问卷数据"))
  assert.match(
    gapReport(localCatalog, { field: "software", industry: "culture", weeks: 1 }).message,
    /4 周/,
  )
})
test("选题组件只接受已发布候选的 ID 和固定依据，不接收链接、自由 HTML 或未知属性", () => {
  const candidates = candidateDirections(localCatalog, { field: "design", industry: "retail" })
  const good = { id: "pear-01", angle: "scope" }
  const other = { id: "herbal-01", angle: "method" }
  const third = { id: "coffee-01", angle: "firstWeek" }
  assert.equal(validatedRank([good, other, third], candidates)[0].id, good.id)
  for (const result of [
    [good, third, { ...other, id: "non-exist" }],
    [good, good, third],
    [good, third, { ...other, href: "javascript:1" }],
    [good, third, { ...other, angle: "<b>虚假成果</b>" }],
    [good, other],
    [good],
  ]) {
    assert.throws(() => validatedRank(result, candidates))
  }
  assert.throws(() => selectedSchema.parse({ ...good, on: { press: "setState" } }))
  const gone = structuredClone(localCatalog)
  gone.works.find((w) => w.id === "pear")!.status = "paused"
  assert.throws(() => validatedRank([good, other, third], candidateDirections(gone, {})))
})
const response = (data: unknown) =>
  Response.json({
    choices: [{ message: { content: JSON.stringify(data) } }],
    usage: { prompt_tokens: 120, completion_tokens: 64 },
  })
const opts = (fetcher: typeof fetch): ModelOptions => ({
  key: "mock-only",
  quota: createQuota({ daily: 5, monthly: 100 }),
  fetcher,
  timeout: 200,
})
const base = { field: "design", industry: "retail" } as const
test("北京地域工作空间仅接收业务空间标识，拒绝把密钥发到自定义域名", () => {
  assert.equal(
    beijingEndpoint("ws-example123"),
    "https://ws-example123.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions",
  )
  assert.equal(
    beijingEndpoint(),
    "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
  )
  assert.throws(() => beijingEndpoint("example.org/abc"))
  assert.throws(() => beijingEndpoint("a@b.com"))
})
test("有密钥但超时、异常响应或虚构来源时退回本地，绝不放宽硬条件", async () => {
  for (const fetcher of [
    async () => response({ items: [{ id: "wrong-id", angle: "scope" }] }),
    async () => new Response("失败", { status: 500 }),
    async () => {
      throw Error("fetch failed")
    },
    async (_: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) =>
        init?.signal?.addEventListener("abort", () => reject(Error("timeout"))),
      ),
  ]) {
    const rec = await advise(localCatalog, base, { ...opts(fetcher), timeout: 10 })
    assert.equal(rec.via, "rules")
    assert.deepEqual(
      rec.items.map((i) => i.id),
      matchDirections(localCatalog, base).map((d) => d.id),
    )
    assert.ok(rec.issue)
  }
})
test("人工模式不触发模型，空结果不消耗调用次数", async () => {
  let attempts = 0
  const options = opts(async () => {
    attempts++
    return response(null)
  })
  assert.equal((await advise(localCatalog, base, { ...options, key: "" })).via, "rules")
  assert.equal((await advise(localCatalog, { weeks: 1 }, options)).items.length, 0)
  assert.equal(attempts, 0)
})
test("模型仅为合格方向排序，保留单次来源，触发额度后不再发起请求", async () => {
  let attempts = 0
  const options = opts(async (url, init) => {
    attempts++
    assert.equal(String(url), "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions")
    const body = JSON.parse(String(init!.body))
    assert.equal(body.response_format.json_schema.strict, true)
    assert.equal(body.enable_thinking, false)
    assert.ok(!JSON.stringify(body).includes("https://art.jzxy"))
    return response({
      items: [
        { id: "herbal-01", angle: "method" },
        { id: "pear-01", angle: "scope" },
        { id: "coffee-01", angle: "firstWeek" },
      ],
    })
  })
  options.quota = createQuota({ daily: 1, monthly: 10 })
  const first = await advise(localCatalog, base, options)
  assert.equal(first.via, "ai")
  assert.equal(first.items[0].id, "herbal-01")
  assert.equal((await advise(localCatalog, base, options)).issue, "quota")
  assert.equal(attempts, 1)
})
test("提取的模型建议仍由本人确认，未知属性导致降级", async () => {
  const text = "经管，想观察一个校内现象，五周"
  const good = {
    field: "research",
    industry: "campus",
    weeks: 5,
    budget: null,
    level: null,
    teamSize: null,
    excluded: [],
  }
  const r = await parseProfile(
    text,
    opts(async () => response(good)),
  )
  assert.equal(r.via, "ai")
  assert.equal(r.profile.industry, "campus")
  assert.equal(
    (
      await parseProfile(
        text,
        opts(async () => response({ ...good, note: "伪造" })),
      )
    ).via,
    "rules",
  )
})
test("接口拒绝跨源、未授权、超长或额外字段，不传递学生笔记", async () => {
  let sent = 0
  const handler = makeCoachHandler(
    async () => localCatalog,
    opts(async () => {
      sent++
      return response({})
    }),
  )
  const request = (body: object, origin = "http://localhost:3000") =>
    new Request("http://localhost:3000/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    })
  const valid = { mode: "rank", consent: true, permitted: true, constraints: { weeks: 1 } }
  assert.equal((await handler(request(valid, "https://elsewhere.example"))).status, 403)
  for (const item of [
    { ...valid, consent: false },
    { ...valid, permitted: false },
    { ...valid, notes: "private" },
    { ...valid, constraints: { weeks: -1 } },
    { ...valid, constraints: { focus: "missing-work" } },
    { ...valid, mode: "parse", text: "长".repeat(12000) },
    { mode: "parse", consent: true, permitted: true, text: "学号为 2100003334 的学生" },
  ]) {
    assert.ok((await handler(request(item))).status >= 400)
  }
  const res = await handler(request(valid))
  assert.match(res.headers.get("Content-Type") ?? "", /ndjson/)
  const output = []
  for await (const event of readFeed(res)) output.push(event.type)
  assert.deepEqual(output, ["meta", "end"])
  assert.equal(sent, 0)
})
test("截断的选题流或额外动作无效，已核验条目正常读出", async () => {
  const lines = [
    { type: "meta", via: "rules" },
    { type: "item", value: suggestions(localCatalog, base)[0] },
    { type: "end" },
  ]
  const run = async (events: unknown[]) => {
    const stream = new Response(events.map((x) => JSON.stringify(x) + "\n").join(""))
    const all = []
    for await (const e of readFeed(stream)) all.push(e)
    return all
  }
  assert.deepEqual(await run(lines), lines)
  await assert.rejects(() => run(lines.slice(0, 2)))
  await assert.rejects(() => run([lines[0], { ...lines[1], action: "redirect" }, lines[2]]))
})

test("估算只取完整周数，避免把明确否定的技能和行业当作偏好", () => {
  assert.equal(extractLocal("我学设计，不会编程，想做博物馆导览").field, "design")
  assert.equal(extractLocal("我学计算机，不想做电商，希望做校园活动").industry, "campus")
  assert.equal(extractLocal("经管专业，没有编程经验").field, "research")
  assert.equal(extractLocal("只有1.5个月").weeks, 6)
  assert.equal(extractLocal("还有一个半月").weeks, 6)
  assert.equal(extractLocal("预算 80.5 元，还剩 3.5 周").budget, 80)
  assert.equal(extractLocal("只有 3.5 周").weeks, 3)
  assert.equal(extractLocal("预算 100 元").budget, 100)
  assert.equal(extractLocal("我有100元预算").budget, 100)
  assert.equal(extractLocal("只有100预算").budget, 100)
})

test("日历日期不放宽工期，零头、被否定的条件和先后修正按保守方向处理", () => {
  assert.equal(extractLocal("我学计算机，12月24日提交，只有七天").weeks, 1)
  assert.equal(mergeInput({ weeks: 1 }, "十二月答辩", { weeks: 48 }).weeks, 1)
  assert.equal(extractLocal("十二月答辩").weeks, undefined)
  assert.equal(mergeInput({}, "十二月答辩", { weeks: 48 }).weeks, undefined)
  assert.equal(mergeInput({}, "并没有300元", { budget: 300 }).budget, undefined)
  assert.equal(extractLocal("预算还没定，8周完成").budget, undefined)
  assert.equal(extractLocal("预算不是100元，现在只有40元").budget, 40)
  assert.equal(extractLocal("不是一周，现在有四周").weeks, 4)
  assert.equal(extractLocal("预算为零，12月结题").budget, 0)
  assert.equal(extractLocal("还有半个星期").weeks, 1)
  assert.equal(extractLocal("还剩半周").weeks, 1)
  assert.equal(extractLocal("原来有6周，现在只剩1周").weeks, 1)
  assert.equal(extractLocal("我还剩7天，不是两个月").weeks, 1)
  assert.equal(extractLocal("只有2周，不是6周").weeks, 2)
  assert.equal(mergeInput({ weeks: 1 }, "不是8周").weeks, 1)
  assert.equal(mergeInput({ budget: 0 }, "没有300元").budget, 0)
  assert.equal(extractLocal("过去预算300元，现在只有20元").budget, 20)
  assert.equal(extractLocal("我现在只有半个月").weeks, 2)
  assert.equal(extractLocal("只有 1.5 个月").weeks, 6)
  assert.equal(extractLocal("还剩四到六周").weeks, 4)
  assert.equal(extractLocal("两周到四周，预算 50 到 100 元").budget, 50)
})

test("受访者、样本与队友分开计数，模型不能单凭访谈规模改写团队人数", () => {
  for (const text of [
    "想招募 20 人做问卷",
    "有 2 位同学参加访谈",
    "我能采访三名同学",
    "二十人可参加测试",
    "我们有 20 人愿意接受访谈",
    "我有 8 位同学愿意参加测试",
    "样本量是三十人",
    "可访谈的有 5 人",
    "需要 15 人的反馈",
    "上次访谈了4人",
  ]) {
    assert.equal(extractLocal(text).teamSize, undefined, text)
    assert.equal(mergeInput({}, text, { teamSize: 20 }).teamSize, undefined, text)
  }
  assert.equal(extractLocal("能访谈20人，我一个人做").teamSize, 1)
  assert.equal(extractLocal("招募12名同学参与测试，我和室友两人一组").teamSize, 2)
  assert.equal(extractLocal("团队3人，想采访10位同学").teamSize, 3)
  assert.equal(extractLocal("我和两位同学一起做，能访问12人").teamSize, 3)
  assert.equal(extractLocal("2人小组能访谈二十人").teamSize, 2)
  assert.equal(extractLocal("单人调研，5人接受访谈").teamSize, 1)
  assert.equal(extractLocal("原来三人，现在两个人做").teamSize, 2)
  assert.equal(mergeInput({ teamSize: 2 }, "有12人愿意试用", { teamSize: 12 }).teamSize, 2)
})
