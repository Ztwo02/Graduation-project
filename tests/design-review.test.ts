import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { computingRoutes, patternBlueprint } from "../web/lib/computing"
import { newExample, ownBlueprint, revise, trackNames } from "../web/lib/blueprint"
import {
  activeCases,
  inspectDesign,
  proposedWeek,
  designReport,
  designMarkdown,
} from "../web/lib/design-review"

const routes = computingRoutes(localCatalog)
test("所有示例只留下本人的改法，不代写学生结论。下载稿只引用对应的原作", () => {
  for (const r of routes) {
    const b = patternBlueprint(r)
    assert.deepEqual(
      inspectDesign(b).issues.map((x) => x.part),
      ["idea"],
    )
    const md = designMarkdown(designReport(b, r))
    assert.ok(md.includes("<" + r.work.url + ">"))
    assert.ok(md.includes("实际结果需另行记录"))
    assert.ok(md.includes("待本人核对"))
    assert.ok(md.includes("还需核对"))
    assert.ok(!md.includes(b.key))
    assert.ok(!md.includes(b.features[0].id))
    assert.throws(() => designReport(b))
    assert.throws(() =>
      designReport(
        b,
        routes.find((x) => x.work.id !== r.work.id),
      ),
    )
    const done = revise(b, {
      kind: "overview",
      patch: { difference: "只改变一项，保留一份对照表。" },
    })
    assert.deepEqual(inspectDesign(done).issues, [])
    assert.ok(!designMarkdown(designReport(done, r)).includes("还需核对"))
  }
})
test("功能取舍同步影响覆盖和边界提示，撤回后保留用例，新增核心功能指向缺口", () => {
  const b = patternBlueprint(routes[0])
  const later = revise(b, { kind: "features", id: b.features[0].id, patch: { priority: "out" } })
  assert.equal(later.cases.length, 4)
  assert.equal(activeCases(later).length, 1)
  const lower = inspectDesign(later)
  assert.equal(lower.covered, 1)
  assert.ok(lower.issues.some((x) => x.message.includes("边界")))
  const more = revise(later, {
    kind: "features",
    id: b.features[2].id,
    patch: { priority: "first" },
  })
  assert.equal(inspectDesign(more).missing[0].name, b.features[2].name)
  const conflict = revise(b, {
    kind: "addCase",
    value: { ...newExample(b.features[0].id), input: b.cases[0].input, expected: "完全相反" },
  })
  assert.ok(inspectDesign(conflict).issues.some((x) => x.message.includes("不同预期")))
})
test("独立课题能生成不依赖原作、可补写的任务建议。未绑定、空白与超长输入不冒充完整", () => {
  for (const track of Object.keys(trackNames) as (keyof typeof trackNames)[]) {
    const b = ownBlueprint("我自己的课题", track)
    assert.equal(inspectDesign(b).covered, 0)
    assert.ok(inspectDesign(b).issues.some((x) => x.part === "week"))
    b.features[0].name = "长".repeat(320)
    b.cases[0].input = "甲".repeat(320)
    b.cases[0].expected = "乙".repeat(320)
    b.entities[0].name = "表".repeat(320)
    const suggestion = proposedWeek(b)
    assert.ok(suggestion.every((t) => !t.done && t.action.length <= 320 && t.proof.length <= 320))
    assert.ok(suggestion[1].action.includes("长"))
    assert.ok(!b.week[1].action)
    assert.ok(!designMarkdown(designReport(b)).includes("公开来源"))
  }
})
test("Markdown 对用户输入做纯文字处理，防止标题、图片或链接被解释为文档结构", () => {
  const b = ownBlueprint("![诱导](https://example.org/track)", "other")
  b.overview.goal = "<img src=x>\n## 伪造章节"
  const md = designMarkdown(designReport(b))
  assert.ok(!md.includes("![诱导]"))
  assert.ok(!md.includes("<img"))
  assert.ok(!md.includes("\n## 伪造章节"))
  assert.ok(md.includes("伪造章节"))
})
