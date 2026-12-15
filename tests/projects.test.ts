import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { fromMessage } from "../web/lib/planner"
import { newProject, projectSchema, asProfile, unchanged } from "../web/lib/projects"
import { readShelf, emptyShelf, changeShelf, assistance, studyDraft } from "../web/lib/shelf"
const item = localCatalog.directions.find((d) => d.id === "study-room-01")!
const profile = fromMessage("计算机专业，四周校园自习室，敏感的未保存描述")
const fresh = () =>
  newProject(item, profile, { focus: 0, subject: "东楼自习区", aim: "找出重叠预约" }, "OpenAI")
test("恢复旧记录后分方向保留服务名，个人方案不保留原话、密钥或同意状态", () => {
  const { projects, openaiAssisted, ...legacy } = emptyShelf()
  const data = readShelf({ ...legacy, aiAssisted: ["old"] })
  assert.deepEqual(data.projects, [])
  assert.equal(assistance(data, "old"), "千问")
  const p = fresh()
  assert.doesNotMatch(JSON.stringify(p), /未保存|consent|interest|API_KEY/)
  assert.equal(asProfile(p).pin, item.id)
  assert.ok(unchanged(p, item))
  assert.throws(() => projectSchema.parse({ ...p, conditions: profile.conditions }))
  assert.throws(() => projectSchema.parse({ ...p, consent: true }))
  const changed = structuredClone(item)
  changed.studio!.choices[0].title = "新方向"
  assert.ok(!unchanged(p, changed))
  const both = changeShelf(data, { type: "assisted", service: "openai", id: "old" })
  assert.equal(assistance(both, "old"), "千问和 OpenAI")
})
test("同一方向可保存多份，各自记录和勾选独立，重放或删除不复活已清除的记录", () => {
  const a = fresh(),
    b = fresh()
  let s = emptyShelf()
  for (const value of [a, b, a]) s = changeShelf(s, { type: "project", value })
  assert.equal(s.projects.length, 2)
  for (const week of [2, 1, 2]) s = changeShelf(s, { type: "tick", key: b.key, week, on: true })
  s = changeShelf(s, { type: "entry", key: b.key, field: "material", value: "手绘时间轴" })
  assert.deepEqual(s.projects[0].progress, [1, 2])
  assert.equal(s.projects[0].record.material, "手绘时间轴")
  assert.deepEqual(s.projects[1], a)
  s = changeShelf(s, { type: "removeProject", key: b.key })
  assert.equal(changeShelf(s, { type: "tick", key: b.key, week: 1, on: true }), s)
  assert.equal(s.projects.length, 1)
  assert.deepEqual(changeShelf(s, { type: "reset" }), emptyShelf())
})
test("旧稿只采纳本人勾选的字段，另一窗口修改过的字段不能被覆盖", () => {
  const original = studyDraft(item)
  const value = { ...original, title: "新标题", ask: "新问题" }
  const base = changeShelf(emptyShelf(), { type: "start", id: item.id, value: original })
  const action = {
    type: "apply" as const,
    id: item.id,
    before: original,
    value,
    fields: ["title" as const],
  }
  const applied = changeShelf(base, action)
  assert.deepEqual(applied.drafts[item.id], { ...original, title: "新标题" })
  assert.equal(changeShelf(applied, { ...action, value: { ...value, title: "过期标题" } }), applied)
  assert.deepEqual(changeShelf(emptyShelf(), action), emptyShelf())
})
