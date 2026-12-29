import assert from "node:assert/strict"
import test from "node:test"
import {
  blueprintSchema,
  copyBlueprint,
  newEntity,
  newExample,
  newFeature,
  newTask,
  ownBlueprint,
  revise,
  type DesignEdit,
} from "../web/lib/blueprint"
import { changeShelf, emptyShelf, pendingSchema, readShelf } from "../web/lib/shelf"

test("自拟题目不需要作品。旧收藏和讨论单保持原样，删除和重放不复活方案", () => {
  const { designs: _, ...v05 } = emptyShelf()
  v05.saved = ["camera"]
  const old = readShelf(v05)
  const b = ownBlueprint("  校内维修 ", "other")
  const create = { type: "createDesign", value: b } as const
  const shelf = changeShelf(old, create)
  assert.equal(b.overview.title, "校内维修")
  assert.equal(b.origin, undefined)
  assert.deepEqual(shelf.saved, ["camera"])
  assert.equal(changeShelf(shelf, create), shelf)
  const edit = {
    type: "editDesign",
    key: b.key,
    edit: { kind: "overview", patch: { title: "数码维修" } },
  } as const
  assert.equal(changeShelf(shelf, edit).designs[0].overview.title, "数码维修")
  const removed = changeShelf(shelf, { type: "deleteDesign", key: b.key })
  assert.deepEqual(removed, old)
  assert.equal(changeShelf(removed, edit), removed)
  assert.deepEqual(changeShelf(shelf, { type: "reset" }), emptyShelf())
})
test("每项功能、数据、用例、任务独立合并。删除不能让用例指向另一行", () => {
  const b = ownBlueprint("排课", "backend")
  const f = newFeature(),
    e = newEntity(),
    t = newTask("画表", "一张表")
  const c = newExample(f.id, "invalid")
  const edits: DesignEdit[] = [
    { kind: "addFeature", value: f },
    { kind: "addEntity", value: e },
    { kind: "addCase", value: c },
    { kind: "addTask", value: t },
    { kind: "features", id: f.id, patch: { name: "调课", priority: "later" } },
    { kind: "features", id: f.id, patch: { module: "Schedule" } },
    { kind: "entities", id: e.id, patch: { name: "Course" } },
    { kind: "cases", id: c.id, patch: { input: "空", expected: "拒绝" } },
    { kind: "week", id: t.id, patch: { proof: "草图" } },
  ]
  const log = pendingSchema.parse(edits.map((edit) => ({ type: "editDesign", key: b.key, edit })))
  const next = log.reduce(
    changeShelf,
    changeShelf(emptyShelf(), { type: "createDesign", value: b }),
  ).designs[0]
  assert.deepEqual(next.features[1], { ...f, name: "调课", priority: "later", module: "Schedule" })
  assert.deepEqual(next.entities[1], { ...e, name: "Course" })
  assert.equal(next.cases[2].expected, "拒绝")
  assert.equal(next.week.at(-1)?.proof, "草图")
  assert.deepEqual(edits.reduce(revise, next), next)
  const remove = { kind: "remove", group: "features", id: f.id } as const
  assert.equal(revise(next, remove), next)
  const detached = revise(next, { kind: "cases", id: c.id, patch: { feature: "" } })
  const after = revise(detached, remove)
  assert.equal(after.features.length, 1)
  assert.deepEqual(revise(after, edits[4]), after)
  assert.equal(revise(after, { kind: "addCase", value: newExample(f.id) }), after)
  assert.equal(revise(after, { kind: "cases", id: c.id, patch: { feature: f.id } }), after)
})
test("任务改写后必须重新确认，复制方案保留内容但重置进度", () => {
  const b = ownBlueprint("简".repeat(84) + "🎨", "graphics")
  const t = b.week[0]
  const check = { kind: "check", id: t.id, action: "拍一张", proof: "截图", done: true } as const
  assert.equal(revise(b, check).week[0].done, false)
  const done = revise(
    revise(b, { kind: "week", id: t.id, patch: { action: check.action, proof: check.proof } }),
    check,
  )
  assert.equal(done.week[0].done, true)
  const copy = copyBlueprint(done)
  assert.notEqual(copy.key, done.key)
  assert.equal(copy.week[0].done, false)
  assert.equal(copy.week[0].proof, "截图")
  assert.equal(copy.overview.title.isWellFormed(), true)
  const changed = revise(done, { kind: "week", id: t.id, patch: { action: "再拍" } })
  assert.equal(changed.week[0].done, false)
  assert.equal(revise(changed, check).week[0].done, false)
})
test("拒绝不明确的关联、无效字段与越界文字", () => {
  const b = ownBlueprint("看板", "web")
  assert.throws(() => blueprintSchema.parse({ ...b, cases: [newExample(crypto.randomUUID())] }))
  assert.throws(() => blueprintSchema.parse({ ...b, features: [...b.features, b.features[0]] }))
  for (const edit of [
    { kind: "overview", patch: { title: "长".repeat(91) } },
    { kind: "track", value: "unknown" },
    { kind: "week", id: b.week[0].id, patch: { done: true } },
    { kind: "entities", id: b.entities[0].id, patch: { module: "越权" } },
    { kind: "features", id: b.features[0].id, patch: { id: crypto.randomUUID() } },
  ])
    assert.throws(() => pendingSchema.parse([{ type: "editDesign", key: b.key, edit }]))
})

test("首版与暂缓反复切换时，处理规则和不做原因分开保存", () => {
  const b = ownBlueprint("余量检查", "backend")
  const id = b.features[0].id
  const edits: DesignEdit[] = [
    { kind: "features", id, patch: { logic: "在同一事务核对容量" } },
    { kind: "features", id, patch: { priority: "later", deferral: "先走通单人流程" } },
    { kind: "features", id, patch: { priority: "first" } },
  ]
  const next = pendingSchema
    .parse(edits.map((edit) => ({ type: "editDesign", key: b.key, edit })))
    .reduce(changeShelf, changeShelf(emptyShelf(), { type: "createDesign", value: b })).designs[0]
  assert.equal(next.features[0].logic, "在同一事务核对容量")
  assert.equal(next.features[0].deferral, "先走通单人流程")
})

test("模块与数据的读写关系稳定，重复或失效的引用不能写回", () => {
  const b = ownBlueprint("窗口", "web")
  const feature = b.features[0].id,
    entity = b.entities[0].id
  const edit = { kind: "access", feature, entity, mode: "both" } as const
  const linked = revise(b, edit)
  assert.equal(linked.access.length, 1)
  assert.equal(revise(linked, { ...edit, mode: "read" }).access[0].mode, "read")
  assert.equal(revise(linked, { ...edit, mode: null }).access.length, 0)
  for (const access of [
    [...linked.access, ...linked.access],
    [{ ...linked.access[0], feature: crypto.randomUUID() }],
    [{ ...linked.access[0], mode: "other" }],
  ]) {
    assert.equal(blueprintSchema.safeParse({ ...b, access }).success, false)
  }
  const removed = revise(linked, { kind: "remove", group: "entities", id: entity })
  assert.equal(removed.access.length, 0)
  assert.equal(revise(removed, edit), removed)
  const unlinked = revise(
    { ...linked, cases: [] },
    { kind: "remove", group: "features", id: feature },
  )
  assert.equal(unlinked.access.length, 0)
  assert.equal(revise(unlinked, edit), unlinked)
  const pause = revise(linked, { kind: "features", id: feature, patch: { priority: "later" } })
  assert.deepEqual(pause.access, linked.access)
})
