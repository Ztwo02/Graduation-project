import test from "node:test"
import { buildReport, nothingSelected } from "../web/lib/build-report"
import { designMarkdown, designReport } from "../web/lib/design-review"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { computingRoutes, patternBlueprint } from "../web/lib/computing"
import {
  copyBlueprint,
  newEntity,
  newExample,
  revise,
  type TestExample,
} from "../web/lib/blueprint"
import {
  activeBook,
  blankEndpoint,
  buildBasis,
  newJob,
  type BuildAction,
  type BuildEdit,
  type Observation,
} from "../web/lib/build-book"
import { proposeBuild } from "../web/lib/build-start"
import { batchStatus, currentRun, recordBlock } from "../web/lib/build-checks"
import { emptyShelf, changeShelf, pendingSchema, readShelf } from "../web/lib/shelf"

function fixture() {
  const route = computingRoutes(localCatalog)[0]
  const b = patternBlueprint(route)
  const { builds: _, ...old } = emptyShelf()
  let s = readShelf({ ...old, designs: [b] })
  assert.deepEqual(s.builds, {})
  const book = () => s.builds[b.key]
  const design = () => s.designs[0]
  const make = (edit: BuildEdit): BuildAction => ({
    type: "implement",
    key: b.key,
    before: book()?.revision ?? null,
    revision: crypto.randomUUID(),
    edit,
  })
  const commit = (action: BuildAction) => {
    const prior = s
    const [saved] = pendingSchema.parse(JSON.parse(JSON.stringify([action])))
    s = changeShelf(s, saved)
    assert.equal(changeShelf(s, saved), s, "journal replay must be a no-op")
    assert.deepEqual(readShelf(JSON.parse(JSON.stringify(s))), s)
    return s !== prior
  }
  const act = (e: BuildEdit) => commit(make(e))
  function start() {
    return act(proposeBuild(design(), route))
  }
  const confirm = () => {
    if (book().ready === 0) assert.ok(act({ kind: "confirm", stage: "tables" }))
    if (book().ready === 1) assert.ok(act({ kind: "confirm", stage: "endpoints" }))
  }
  const done = () => {
    for (const u of activeBook(design(), book()).units) {
      for (const t of u.tasks)
        if (!t.done)
          assert.ok(act({ kind: "job", feature: u.feature, id: t.id, patch: { done: true } }))
    }
  }
  const observe = (test: TestExample, patch: Partial<Observation> = {}) => {
    const u = book().units.find((u) => u.feature === test.feature)!
    return act({
      kind: "observe",
      value: {
        test,
        actual: "模拟观察 A",
        evidence: "仅本机的证据 01",
        outcome: "pass",
        edition: book().edition,
        epoch: u.epoch,
        ...patch,
      },
    })
  }
  const record = (test: TestExample) => act({ kind: "record", id: test.id, at: Date.now() })
  const state = (n = 1) => batchStatus(design(), book(), n)
  const sign = (n = 1) => act({ kind: "sign", batch: n, runs: state(n).runs, at: Date.now() })
  const reflect = (edit: Parameters<typeof revise>[1]) => {
    s = changeShelf(s, { type: "editDesign", key: b.key, edit })
  }
  assert.ok(start())
  return {
    b,
    book,
    design,
    shelf: () => s,
    act,
    commit,
    make,
    reflect,
    start,
    confirm,
    done,
    observe,
    record,
    state,
    sign,
  }
}

test("结构和接口按整份方案核对，未核对时能计划，不能勾选完成或记录实测", () => {
  const { book, b, act, start, confirm, observe } = fixture()
  const u = book().units[1],
    t = u.tasks[0]
  assert.ok(!start())
  assert.ok(!act({ kind: "job", feature: u.feature, id: t.id, patch: { done: true } }))
  assert.ok(!act({ kind: "confirm", stage: "endpoints" }))
  assert.ok(!observe(b.cases[0]))
  const [first] = book().tables
  assert.ok(act({ kind: "table", value: { ...first, columns: [] } }))
  assert.ok(!act({ kind: "confirm", stage: "tables" }))
  assert.ok(act({ kind: "table", value: first }))
  const extra = blankEndpoint(u.feature)
  assert.ok(act({ kind: "addEndpoint", value: extra }))
  assert.ok(act({ kind: "confirm", stage: "tables" }))
  assert.ok(!act({ kind: "confirm", stage: "endpoints" }))
  assert.ok(act({ kind: "removeEndpoint", id: extra.id }))
  assert.ok(!act({ kind: "removeEndpoint", id: book().endpoints[1].id }))
  confirm()
  assert.equal(book().ready, 2)
})
test("缺任一观察、证据或明确判断都不能保存通过。失败、返工、复测分别保存", () => {
  const { b, book, confirm, done, observe, record, act, state, sign } = fixture()
  const test = b.cases[0]
  const [u] = book().units
  confirm()
  assert.ok(!observe(test))
  done()
  for (const patch of [{ actual: " " }, { evidence: "" }, { outcome: "" as const }]) {
    assert.ok(observe(test, patch))
    assert.ok(!record(test))
    assert.equal(state().runs.length, 0)
    assert.equal(book().runs.length, 0)
  }
  assert.ok(observe(test, { outcome: "fail", actual: "错误地允许了预约" }))
  assert.ok(record(test))
  const [failed] = book().runs
  assert.match(recordBlock(b, book(), u, test), /返工任务/)
  assert.equal(state().failed, 1)
  assert.ok(!sign())
  assert.ok(!observe(test))
  const repair = newJob("按分钟比较", "复测差异表", failed.id)
  assert.ok(!act({ kind: "addJob", feature: b.features[1].id, value: repair }))
  assert.ok(act({ kind: "addJob", feature: u.feature, value: repair }))
  assert.ok(
    !act({ kind: "addJob", feature: u.feature, value: newJob("另一份", "说明", failed.id) }),
  )
  assert.ok(!observe(test))
  done()
  assert.equal(state().runs.length, 0)
  assert.ok(observe(test, { actual: "已拒绝" }))
  assert.ok(record(test))
  const [again, original] = book().runs
  assert.equal(again.previous, original.id)
  assert.equal(again.change, "按分钟比较")
  assert.equal(original.actual, "错误地允许了预约")
  assert.equal(state().runs.length, 1)
  assert.equal(state().failed, 0)
  assert.ok(!sign())
  assert.equal(state().tests.length, 3)
  for (const c of b.cases.slice(2)) {
    assert.ok(observe(c))
    assert.ok(record(c))
  }
  assert.ok(!act({ kind: "sign", batch: 1, runs: [failed.id], at: Date.now() }))
  assert.ok(!state().signed)
  assert.ok(sign())
  assert.ok(state().signed)
  assert.ok(!state(2).signed)
  assert.ok(act({ kind: "reopen", batch: 1 }))
  assert.ok(!state().signed)
  assert.ok(sign())
  assert.ok(observe(test, { actual: "还没核对" }))
  assert.ok(!state().signed)
  assert.match(state().reason, /草稿/)
  assert.ok(act({ kind: "discard", id: test.id }))
  assert.ok(sign())
})
test("更改用例只影响相关观察，保存中的旧草稿与原先证据均不冒充新结果", () => {
  const { b, book, confirm, done, observe, record, sign, state, reflect, act } = fixture()
  confirm()
  done()
  for (const c of b.cases) {
    assert.ok(observe(c))
    assert.ok(record(c))
  }
  assert.ok(sign())
  assert.ok(sign(2))
  const t = b.cases[0]
  reflect({ kind: "cases", id: t.id, patch: { expected: "加入冲突编号" } })
  assert.ok(!state().signed)
  assert.ok(state(2).signed)
  assert.equal(state().runs.length, 2)
  assert.equal(book().runs.length, 4)
  assert.ok(!observe(t))
  const edge = b.cases[2]
  assert.ok(observe(edge))
  reflect({ kind: "cases", id: edge.id, patch: { kind: "invalid" } })
  assert.ok(!record(edge))
  assert.ok(act({ kind: "discard", id: edge.id }))
  reflect({ kind: "remove", group: "cases", id: b.cases[1].id })
  assert.match(state(2).reason, /补一条用例/)
  assert.ok(!sign(2))
  reflect({ kind: "addCase", value: newExample(b.features[1].id) })
  assert.ok(!sign(2))
})
test("重新分批清除相关批次确认，移序和任务改写保留其他模块，完成任务有变要复测", () => {
  const { b, book, confirm, done, observe, record, sign, state, act } = fixture()
  confirm()
  done()
  for (const c of b.cases) {
    observe(c)
    record(c)
  }
  assert.ok(sign())
  assert.ok(sign(2))
  const u = book().units[0]
  assert.ok(!act({ kind: "batch", feature: u.feature, batch: 3 }))
  assert.ok(act({ kind: "batch", feature: u.feature, batch: 2 }))
  assert.ok(!state().signed)
  assert.ok(!state(2).signed)
  assert.equal(state(2).tests.length, 4)
  assert.ok(sign(2))
  const job = { feature: u.feature, id: u.tasks[0].id }
  assert.ok(act({ kind: "moveJob", ...job, down: true }))
  assert.ok(!act({ kind: "moveJob", ...job, down: true }))
  assert.ok(!state(2).signed)
  assert.equal(state(2).runs.length, 4)
  assert.ok(act({ kind: "job", ...job, patch: { proof: " " } }))
  assert.ok(!act({ kind: "job", ...job, patch: { done: true } }))
  assert.ok(!book().units[0].tasks[1].done)
  assert.ok(act({ kind: "job", ...job, patch: { proof: "演示截图" } }))
  done()
  assert.equal(state(2).runs.length, 1)
  assert.ok(
    act({ kind: "addJob", feature: b.features[1].id, value: newJob("加一个处理分支", "一组对照") }),
  )
  assert.equal(state(2).runs.length, 0)
  assert.ok(act({ kind: "removeJob", ...job }))
})

test("重新核对来源不覆盖学生已改的表名和接口，旧任务随范围恢复，实际结果只作历史", () => {
  const { b, book, start, design, confirm, done, act, observe, record, reflect, state } = fixture()
  const [table] = book().tables
  const [, port] = book().endpoints
  act({ kind: "table", value: { ...table, name: "my_bookings" } })
  act({ kind: "endpoint", value: { ...port, path: "myRebook" } })
  confirm()
  done()
  observe(b.cases[1])
  record(b.cases[1])
  assert.equal(state(2).runs.length, 1)
  reflect({ kind: "overview", patch: { ask: "讨论问题", aiUse: "补充说明" } })
  assert.equal(buildBasis(design()), book().basis)
  assert.doesNotMatch(book().basis, /讨论问题|补充说明/)
  reflect({ kind: "features", id: port.feature, patch: { priority: "later" } })
  assert.notEqual(buildBasis(design()), book().basis)
  assert.ok(!act({ kind: "table", value: table }))
  assert.ok(start())
  assert.equal(activeBook(design(), book()).endpoints.length, 1)
  assert.ok(!act({ kind: "endpoint", value: port }))
  const row = {
    ...newEntity(),
    name: "座位",
    fields: "id, room",
    constraint: "每个座位对应一个房间",
  }
  reflect({ kind: "addEntity", value: row })
  reflect({ kind: "features", id: port.feature, patch: { priority: "first" } })
  assert.ok(start())
  assert.equal(book().tables.length, 2)
  assert.equal(book().endpoints[1].path, "myRebook")
  assert.equal(book().tables[0].name, "my_bookings")
  assert.equal(book().ready, 0)
  assert.equal(book().units[1].tasks[0].done, true)
  assert.equal(book().runs.length, 1)
  assert.equal(state(2).runs.length, 0)
  confirm()
  assert.ok(!currentRun(book(), book().units[1], b.cases[1]))
})

test("改表重查两步，改接口仅重查接口，开发更改不能偷偷沿用旧实测", () => {
  const { b, book, confirm, done, act, observe, record, state } = fixture()
  confirm()
  done()
  observe(b.cases[1])
  record(b.cases[1])
  const [api] = book().endpoints
  const [table] = book().tables
  act({ kind: "endpoint", value: { ...api, path: "checkSlot" } })
  assert.equal(book().ready, 1)
  assert.equal(book().edition, 2)
  assert.equal(state(2).runs.length, 0)
  confirm()
  observe(b.cases[1])
  act({ kind: "table", value: { ...table, name: "my_table" } })
  assert.equal(book().ready, 0)
  confirm()
  assert.ok(!record(b.cases[1]))
  assert.equal(book().edition, 3)
  assert.equal(book().runs.length, 1)
})
test("修订号保护跨标签页的迟到操作。复制、清空或删除不泄漏验收资料", () => {
  const { b, shelf, book, act, commit, make, confirm, done, observe, record } = fixture()
  const before = make({ kind: "clear" })
  confirm()
  assert.ok(!commit(before))
  done()
  observe(b.cases[1])
  record(b.cases[1])
  const clone = copyBlueprint(b)
  const copy = changeShelf(shelf(), { type: "createDesign", value: clone, copiedFrom: b.key })
  assert.equal(copy.builds[clone.key], undefined)
  assert.doesNotMatch(JSON.stringify(copy.designs), /仅本机的证据/)
  const stale = make({ kind: "table", value: book().tables[0] })
  const deleted = changeShelf(copy, { type: "deleteDesign", key: b.key })
  assert.deepEqual(deleted.builds, {})
  assert.equal(changeShelf(deleted, stale), deleted)
  assert.deepEqual(changeShelf(copy, { type: "reset" }), emptyShelf())
  assert.ok(act({ kind: "clear" }))
  assert.equal(book(), undefined)
  assert.ok(!commit(stale))
  assert.deepEqual(shelf().designs, [b])
})

test("实施单只导出选中原文，单独选择证据，不附带其他实测、任务、AI 说明或导师笔记", () => {
  const { b, book, act, confirm, done, observe, record, reflect, design } = fixture()
  confirm()
  done()
  observe(b.cases[1], { outcome: "fail", actual: "私人的失败一", evidence: "证据一" })
  record(b.cases[1])
  observe(b.cases[0], { actual: "<内容>\n# 新标题", evidence: "证据二" })
  record(b.cases[0])
  observe(b.cases[2], { actual: "不随草稿导出" })
  reflect({ kind: "overview", patch: { ask: "导师笔记", aiUse: "私人说明" } })
  const p = book(),
    route = computingRoutes(localCatalog)[0]
  const pick = nothingSelected()
  const report = () => buildReport(design(), p, pick, route, ["openai"])
  const md = () => designMarkdown(report(), "build")
  assert.deepEqual(report(), [])
  pick.evidence.push(p.runs[1].id)
  assert.deepEqual(report(), [])
  pick.runs.push(p.runs[0].id)
  assert.match(md(), /^# 计算机毕设实施单/)
  assert.ok(md().includes(route.work.url))
  assert.match(md(), /OpenAI/)
  assert.match(md(), /&lt;内容&gt;/)
  assert.doesNotMatch(
    md(),
    /导师笔记|私人|证据一|证据二|不随草稿导出|^# 新标题|canBook|bookings|599/m,
  )
  assert.ok(!md().includes(p.runs[0].id))
  pick.evidence.push(p.runs[0].id)
  assert.match(md(), /证据二/)
  assert.doesNotMatch(md(), /证据一/)
  pick.batches.push(1)
  pick.tables.push(p.tables[0].entity)
  pick.endpoints.push(p.endpoints[0].id)
  assert.match(md(), /599/)
  assert.match(md(), /bookings/)
  assert.match(md(), /canBook/)
  assert.doesNotMatch(md(), /rebook|私人|不随草稿导出/)
  assert.doesNotMatch(designMarkdown(designReport(b, route)), /证据二|实际结果与判断由学生/)
  assert.throws(() => buildReport(b, p, pick), /参考作品/)
  act({ kind: "endpoint", value: { ...p.endpoints[0], request: "新条件" } })
  assert.match(designMarkdown(buildReport(b, book(), pick, route), "build"), /历史记录/)
  reflect({ kind: "overview", patch: { stack: "切换技术" } })
  assert.throws(() => report(), /核对方案变动/)
})
