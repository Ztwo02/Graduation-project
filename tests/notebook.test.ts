import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { toProfile } from "../web/lib/planner"
import { newProject, type Project } from "../web/lib/projects"
import { trialsFor, pendingTasks, type TrialEdit } from "../web/lib/notebook"
import { emptyShelf, changeShelf, pendingSchema, readShelf, type Shelf } from "../web/lib/shelf"

const d = localCatalog.directions.find((v) => v.id === "study-room-01")!
const first = () => newProject(d, toProfile(), { subject: "自习室", focus: 0, aim: "" })
const create = (s: Shelf, value: Project) => changeShelf(s, { type: "project", value })
const edit = (s: Shelf, key: string, segment: TrialEdit) =>
  changeShelf(s, { type: "trial", key, edit: segment })
function view(s: Shelf, key: string) {
  return trialsFor(
    s.projects.find((p) => p.key === key)!,
    s.notebooks[key],
  )
}

test("旧版笔记只保留一份原文，写入新字段后仍能按原格式读取", () => {
  const { notebooks, ...base } = emptyShelf()
  const project = first()
  project.record = { material: "旧材料", result: "旧结果", next: "" }
  const legacy = readShelf({ ...base, projects: [project] })
  const key = project.key
  const s = edit(legacy, key, {
    kind: "write",
    id: "first",
    field: "expectation",
    value: "计划不冲突",
  })
  assert.deepEqual(s.projects[0], project)
  assert.equal(view(s, key)[0].result, "旧结果")
  assert.doesNotMatch(JSON.stringify(s.notebooks), /旧材料|旧结果/)
  const changed = changeShelf(s, { type: "entry", key, field: "result", value: "在旧版更正" })
  assert.equal(view(changed, key)[0].result, "在旧版更正")
  const last = edit(changed, key, {
    kind: "write",
    id: "first",
    field: "material",
    value: "在新版更正",
  })
  assert.equal(last.projects[0].record.material, "在新版更正")
  assert.equal(view(last, key)[0].expectation, "计划不冲突")
  assert.deepEqual(readShelf(last), last)
})

test("多次试做稳定编号，重放去重。保护另一页的编辑并且删除后不会被旧输入重建", () => {
  const project = first(),
    another = first()
  const key = project.key
  const id = crypto.randomUUID()
  const base = create(create(emptyShelf(), project), another)
  const changes = pendingSchema.parse([
    { type: "trial", key, edit: { kind: "append", id } },
    { type: "trial", key, edit: { kind: "write", id, field: "material", value: "A座" } },
    { type: "trial", key, edit: { kind: "write", id, field: "result", value: "被拒绝" } },
    { type: "trial", key, edit: { kind: "judge", id, value: "different" } },
  ])
  const entered = changes.reduce(changeShelf, base)
  assert.deepEqual(changes.reduce(changeShelf, entered), entered)
  assert.equal(entered.recentProject, key)
  assert.deepEqual(entered.projects, base.projects)
  const before = view(entered, key)[1]
  assert.equal(before.no, 2)
  assert.equal(before.outcome, "different")
  const revised = edit(entered, key, { kind: "write", id, field: "next", value: "换座" })
  assert.equal(edit(revised, key, { kind: "remove", before }), revised)
  const erased = edit(revised, key, { kind: "remove", before: view(revised, key)[1] })
  assert.equal(view(erased, key).length, 1)
  assert.equal(changes.slice(1).reduce(changeShelf, erased), erased)
  const third = edit(erased, key, { kind: "append", id: crypto.randomUUID() })
  assert.equal(view(third, key)[1].no, 3)
  assert.equal(view(third, key)[1].material, "")
  assert.equal(view(third, key)[1].outcome, "")
  assert.equal(view(third, another.key).length, 1)
  const gone = changeShelf(third, { type: "removeProject", key })
  assert.equal(gone.notebooks[key], undefined)
  assert.equal(gone.recentProject, another.key)
  assert.equal(changes.reduce(changeShelf, gone), gone)
  assert.deepEqual(changeShelf(entered, { type: "reset" }), emptyShelf())
})

test("导师反馈和待办独立于周计划，修改已完成任务要重新确认，旧勾选不会误勾另一项", () => {
  const p = first(),
    key = p.key
  const id = "first",
    assignment = "补一个相接样本"
  let s = create(emptyShelf(), p)
  s = edit(s, key, { kind: "write", id, field: "assignment", value: assignment })
  s = edit(s, key, { kind: "write", id, field: "feedback", value: "注意起点" })
  assert.equal(pendingTasks(view(s, key))[0].assignment, assignment)
  const check = { kind: "check" as const, id, assignment, on: true }
  s = edit(s, key, check)
  assert.deepEqual(pendingTasks(view(s, key)), [])
  s = edit(s, key, { kind: "write", id, field: "assignment", value: "补换座样本" })
  assert.equal(edit(s, key, check), s)
  assert.equal(pendingTasks(view(s, key))[0].feedback, "注意起点")
  assert.deepEqual(s.projects[0].progress, [])
  s = edit(s, key, { kind: "remove", before: view(s, key)[0] })
  assert.equal(view(s, key)[0].feedback, "")
  assert.deepEqual(pendingTasks(view(s, key)), [])
})

test("待写操作逐字段校验，拒绝私自追加模型数据、未知状态和损坏的本机记录", () => {
  const key = crypto.randomUUID(),
    id = crypto.randomUUID()
  for (const edit of [
    { kind: "append", id: "first" },
    { kind: "append", id, ai: true },
    { kind: "write", id, field: "subject", value: "别的题" },
    { kind: "write", id, field: "result", value: "长".repeat(181) },
    { kind: "judge", id, value: "approved" },
  ]) {
    assert.throws(() => pendingSchema.parse([{ type: "trial", key, edit }]))
  }
  assert.throws(() => readShelf({ ...emptyShelf(), notebooks: { [key]: { more: [] } } }))
})

test("采纳一条复查动作时，不覆盖另一页刚写下的计划，也不写观察", () => {
  const project = first()
  const key = project.key
  const current = create(emptyShelf(), project)
  const action = { kind: "suggest" as const, id: "first", task: "只换到 B 座" }
  const saved = edit(current, key, action)
  const row = view(saved, key)[0]
  assert.equal(row.next, action.task)
  assert.equal(row.result, "")
  const manual = edit(saved, key, {
    kind: "write",
    id: "first",
    field: "next",
    value: "换一个楼层",
  })
  assert.equal(edit(manual, key, action), manual)
})
