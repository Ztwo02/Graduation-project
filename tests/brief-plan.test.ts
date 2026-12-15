import assert from "node:assert/strict"
import test from "node:test"
import { localCatalog } from "../web/lib/catalog"
import { soloConstraints } from "../web/lib/match"
import { primary, resourceLabels, type Resource } from "../web/lib/model"
import { checkDraft } from "../web/lib/pdf-validate"
import { planFor, milestones, draftWithPlan } from "../web/lib/brief-plan"
import { emptyShelf, draftFor, changeShelf, pendingSchema, readShelf } from "../web/lib/shelf"

const coffee = localCatalog.directions.find((d) => d.id === "coffee-01")!
const limits = { ...soloConstraints(true), interest: "不能离开浏览器的测试对话" }
test("只有已确认的结构化条件进入草稿，第一周与导师问题指向当前方向", () => {
  const plan = planFor(localCatalog, coffee, limits)
  const draft = draftWithPlan(coffee, plan, false)
  for (const phrase of [
    "4 周",
    "单人",
    "零预算",
    "受访者",
    "现场调研",
    "专用设备",
    "企业数据",
    coffee.firstWeek,
  ])
    assert.ok(draft.schedule.includes(phrase), phrase)
  assert.match(draft.ask, /4 周/)
  assert.ok(draft.ask.includes(coffee.deliverable))
  assert.ok(draft.ask.includes(coffee.route!.mentor))
  assert.equal(draft.difference, "")
  assert.ok(!JSON.stringify({ draft, plan }).includes(limits.interest))
  assert.throws(() => planFor(localCatalog, coffee, { ...limits, weeks: 2 }))
  assert.throws(() => draftWithPlan(localCatalog.directions[0], plan, true))
  const gone = structuredClone(localCatalog)
  gone.works.find((w) => w.id === "coffee")!.status = "paused"
  assert.throws(() => planFor(gone, coffee, limits))
})
test("所有方向在最长表单数值下都可以导出，里程碑不越过可用周期", () => {
  for (const d of localCatalog.directions) {
    const excluded = (Object.keys(resourceLabels) as Resource[]).filter(
      (k) => !d.resources.includes(k),
    )
    const w = primary(localCatalog, d)
    for (const weeks of [d.weeks[0], 104]) {
      const plan = planFor(localCatalog, d, {
        industry: w.industry,
        field: w.field,
        level: 3,
        weeks,
        teamSize: 50,
        budget: 1000000,
        excluded,
      })
      const draft = draftWithPlan(d, plan, true)
      assert.deepEqual(checkDraft(draft), [], d.id + " " + draft.schedule)
      assert.ok(draft.ask.includes(d.route!.mentor), d.id)
      assert.ok(draft.schedule.includes(d.firstWeek))
      assert.ok(draft.schedule.includes("1000000"))
      assert.ok(draft.schedule.includes("50 人"))
      assert.ok(draft.aiUse.includes("千问"))
      const days = milestones(d, plan.weeks)
      assert.ok(days.at(-1)?.when.includes(String(Math.min(d.weeks[1], weeks))))
      assert.equal(days[0].task, d.firstWeek)
      assert.equal(days.at(-1)?.task, d.measure)
    }
  }
})
test("载入旧工作台后新建不覆盖，显式采纳只改时间栏，并保留另一标签页的并发编辑", () => {
  const legacy = localCatalog.directions[0]
  const personal = {
    ...draftFor(legacy),
    title: "我自己改过",
    schedule: "我原定的安排",
    ask: "自拟问题",
  }
  const old = readShelf({
    saved: ["pear"],
    compared: [legacy.id],
    notes: { pear: "一条旧笔记" },
    drafts: { [legacy.id]: personal },
  })
  const proposal = draftWithPlan(
    legacy,
    planFor(localCatalog, legacy, { weeks: 5, budget: 100 }),
    false,
  )
  const [create, adopt] = pendingSchema.parse([
    { type: "start", id: legacy.id, value: proposal },
    { type: "schedule", id: legacy.id, before: personal.schedule, value: proposal.schedule },
  ])
  assert.deepEqual(changeShelf(emptyShelf(), create).drafts[legacy.id], proposal)
  assert.deepEqual(changeShelf(old, create), old)
  const next = changeShelf(old, adopt)
  assert.deepEqual(next, {
    ...old,
    drafts: { [legacy.id]: { ...personal, schedule: proposal.schedule } },
  })
  assert.equal(changeShelf(next, adopt), next)
  const concurrent = changeShelf(old, {
    type: "draft",
    id: legacy.id,
    field: "schedule",
    value: { ...personal, schedule: "其他标签页的新内容" },
  })
  assert.equal(changeShelf(concurrent, adopt), concurrent)
  const discarded = changeShelf(old, { type: "discard", id: legacy.id })
  assert.equal(changeShelf(discarded, adopt), discarded)
})
