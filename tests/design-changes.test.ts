import assert from "node:assert/strict"
import test from "node:test"
import { copyBlueprint, newExample, newFeature, ownBlueprint, revise } from "../web/lib/blueprint"
import {
  fieldValue,
  maxEdits,
  patchDesign,
  type ReviewPatch,
  type ReviewTarget,
} from "../web/lib/design-changes"
import { designMarkdown, designReport } from "../web/lib/design-review"
import { changeShelf, emptyShelf, pendingSchema, readShelf } from "../web/lib/shelf"

function setup() {
  const b = ownBlueprint("校内讲座的出处", "ai")
  const { designReviews: _, ...old } = emptyShelf()
  const shelf = readShelf({ ...old, designs: [b] })
  const patch = {
    kind: "text",
    target: { group: "overview", field: "goal" },
    before: "",
    after: "库中无依据时如何拒答？",
  } as const
  const edit = { source: "openai", id: crypto.randomUUID(), patch } as const
  const accept = { type: "acceptReview", key: b.key, edit } as const
  const undo = { type: "undoReview", key: b.key, id: edit.id } as const
  return { b, shelf, patch, accept, undo }
}
test("v0.6 草稿可继续使用，采纳一处修改可以跨重载撤回，使用说明独立保留", () => {
  const { b, shelf, accept, undo, patch } = setup()
  assert.deepEqual(shelf.designReviews, {})
  assert.deepEqual(pendingSchema.parse([accept, undo]), [accept, undo])
  const updated = readShelf(JSON.parse(JSON.stringify(changeShelf(shelf, accept))))
  assert.equal(updated.designs[0].overview.goal, patch.after)
  assert.equal(changeShelf(updated, accept), updated)
  const other = changeShelf(updated, {
    type: "editDesign",
    key: b.key,
    edit: { kind: "overview", patch: { title: "手写题目" } },
  })
  const rolled = changeShelf(other, undo)
  assert.equal(rolled.designs[0].overview.title, "手写题目")
  assert.equal(rolled.designs[0].overview.goal, "")
  assert.deepEqual(rolled.designReviews[b.key], { services: ["openai"], changes: [] })
  assert.equal(changeShelf(rolled, undo), rolled)
  const report = designMarkdown(
    designReport(rolled.designs[0], undefined, rolled.designReviews[b.key].services),
  )
  assert.match(report, /曾收到OpenAI/)
  assert.doesNotMatch(report, /无依据时|授权|本机修改记录/)
})
test("修改、撤回和清除记录都只作用于看过的版本", () => {
  const { b, shelf, accept, undo } = setup()
  const manual = {
    type: "editDesign",
    key: b.key,
    edit: { kind: "overview", patch: { goal: "来自另一标签" } },
  } as const
  const newer = changeShelf(shelf, manual)
  assert.equal(changeShelf(newer, accept), newer)
  const after = changeShelf(changeShelf(shelf, accept), manual)
  assert.equal(changeShelf(after, undo), after)
  const keep = changeShelf(after, { type: "forgetEdits", key: b.key, ids: [crypto.randomUUID()] })
  assert.deepEqual(keep, after)
  const clear = changeShelf(after, { type: "forgetEdits", key: b.key, ids: [undo.id] })
  assert.equal(clear.designs[0].overview.goal, "来自另一标签")
  assert.deepEqual(clear.designReviews[b.key], { services: ["openai"], changes: [] })
  const deleted = changeShelf(after, { type: "deleteDesign", key: b.key })
  assert.equal(changeShelf(deleted, accept), deleted)
  assert.equal(changeShelf(deleted, undo), deleted)
  assert.deepEqual(deleted, emptyShelf())
})
test("复制只沿用使用标记，不带旧字段和撤回权限。保留最近二十项修改", () => {
  const { b, shelf, patch } = setup()
  let s = changeShelf(shelf, { type: "designConsulted", key: b.key, service: "qwen" })
  for (let i = 0; i <= maxEdits; i++)
    s = changeShelf(s, {
      type: "acceptReview",
      key: b.key,
      edit: {
        source: "openai",
        id: crypto.randomUUID(),
        patch: { ...patch, before: s.designs[0].overview.goal, after: "第" + i + "次" },
      },
    })
  assert.equal(s.designReviews[b.key].changes.length, maxEdits)
  assert.deepEqual(s.designReviews[b.key].services, ["qwen", "openai"])
  const clone = copyBlueprint(s.designs[0])
  const c = changeShelf(s, { type: "createDesign", value: clone, copiedFrom: b.key })
  assert.deepEqual(c.designReviews[clone.key], { services: ["qwen", "openai"], changes: [] })
  assert.deepEqual(changeShelf(c, { type: "reset" }), emptyShelf())
})
test("评审只改可编辑字段，拒绝改进度、私人说明、超长题名、已完成或已换类的条目", () => {
  const { b, accept, patch } = setup()
  const fields: ReviewTarget[] = [
    { group: "overview", field: "reason" },
    { group: "features", id: b.features[0].id, field: "logic" },
    { group: "entities", id: b.entities[0].id, field: "constraint" },
    {
      group: "cases",
      id: b.cases[0].id,
      kind: "normal",
      feature: b.features[0].id,
      field: "input",
    },
    { group: "week", id: b.week[0].id, field: "proof" },
  ]
  for (const target of fields) {
    const p = { ...patch, target }
    const changed = patchDesign(b, p)!
    assert.equal(fieldValue(changed, target), patch.after)
    assert.deepEqual(patchDesign(changed, p, true), b)
    if (target.group === "cases")
      assert.equal(
        patchDesign(revise(b, { kind: "cases", id: target.id, patch: { kind: "edge" } }), p),
        undefined,
      )
    if (target.group === "week") {
      const completed = structuredClone(b)
      completed.week[0].done = true
      assert.equal(patchDesign(completed, p), undefined)
    }
  }
  for (const field of ["ask", "aiUse", "id", "priority", "__proto__", "titleURL", "done"])
    assert.throws(() =>
      pendingSchema.parse([
        {
          ...accept,
          edit: { ...accept.edit, patch: { ...patch, target: { group: "overview", field } } },
        },
      ]),
    )
  assert.equal(
    patchDesign(b, {
      ...patch,
      target: { group: "overview", field: "title" },
      before: b.overview.title,
      after: "长".repeat(91),
    }),
    undefined,
  )
})
test("本机可建议新增测试或暂缓，撤回不删除手工改过的用例，不抹掉原规则", () => {
  const { b, accept, shelf } = setup()
  const feature = b.features[0]
  const row = {
    ...newExample(feature.id, "invalid"),
    input: "材料为空",
    expected: "拒绝检索并提示没有依据",
  }
  const example: ReviewPatch = { kind: "example", value: row }
  const withCase = patchDesign(b, example)!
  assert.equal(withCase.cases.length, b.cases.length + 1)
  assert.equal(patchDesign(withCase, example), undefined)
  assert.deepEqual(patchDesign(withCase, example, true), b)
  assert.equal(
    patchDesign(
      revise(withCase, { kind: "cases", id: row.id, patch: { expected: "另一版本" } }),
      example,
      true,
    ),
    undefined,
  )
  assert.equal(changeShelf(shelf, { ...accept, edit: { ...accept.edit, patch: example } }), shelf)
  const p: ReviewPatch = {
    kind: "defer",
    id: feature.id,
    name: feature.name,
    before: "",
    after: "先验证检索",
  }
  assert.equal(patchDesign(b, p), undefined)
  const more = revise(b, { kind: "addFeature", value: newFeature() })
  const after = patchDesign(more, p)!
  assert.equal(after.features[0].priority, "later")
  assert.equal(after.features[0].logic, more.features[0].logic)
  assert.deepEqual(patchDesign(after, p, true), more)
})
