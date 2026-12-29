import test from "node:test"
import assert from "node:assert/strict"
import entries from "../content/computing.json"
import { localCatalog } from "../web/lib/catalog"
import { blueprintSchema, ownBlueprint, revise, trackNames } from "../web/lib/blueprint"
import { guidance } from "../web/lib/technical-guidance"
import {
  computingRoutes,
  filterComputing,
  initialFilters,
  referenceFor,
  findReference,
  patternBlueprint,
} from "../web/lib/computing"

const routes = computingRoutes(localCatalog)
test("每个公开计算机方向匹配一份独立设计。功能、数据和四种输入均可校验", () => {
  const ids = localCatalog.works.filter((w) => w.field === "software").map((w) => w.id)
  const topics = localCatalog.directions.filter((d) => ids.includes(d.workIds[0]))
  assert.equal(ids.length, 12)
  assert.equal(topics.length, 24)
  assert.equal(new Set(routes.map((r) => r.track)).size, 6)
  assert.deepEqual(Object.keys(entries).sort(), topics.map((d) => d.id).sort())
  assert.equal(routes.length, topics.length)
  assert.equal(new Set(routes.map((r) => r.pattern.contract)).size, topics.length)
  for (const route of routes) {
    const b = patternBlueprint(route)
    assert.equal(referenceFor(route).original, route.work.original)
    assert.equal(findReference(routes, b.origin), route)
    assert.equal(b.overview.difference, "")
    assert.equal(b.overview.aiUse, "")
    assert.ok(b.overview.ask)
    assert.ok(b.entities.length)
    for (const e of route.pattern.data) {
      assert.equal(e.access.length, 2)
      assert.ok(e.access.some((x) => x !== "none"))
    }
    for (const f of b.features.slice(0, 2)) {
      assert.ok(b.access.some((a) => a.feature === f.id))
    }
    assert.deepEqual(
      b.features.map((f) => f.priority),
      ["first", "first", "later"],
    )
    assert.deepEqual(
      b.cases.map((c) => c.kind),
      ["normal", "normal", "edge", "invalid"],
    )
    assert.equal(new Set(b.cases.map((c) => c.input)).size, 4)
    for (const f of b.features) {
      assert.ok(f.module && f.name && (f.priority === "first" ? f.logic : f.deferral))
      if (f.priority === "first")
        assert.ok(b.cases.some((c) => c.feature === f.id && c.expected && c.input))
    }
    assert.equal(b.week.length, 3)
    assert.equal(b.week[0].action, route.item.firstWeek)
    assert.ok(b.week.every((t) => t.proof && t.action && !t.done))
    assert.ok(b.week[1].action.includes(b.cases[0].input))
    assert.ok(b.week[2].action.includes(b.cases[2].input))
    assert.notEqual(patternBlueprint(route).key, b.key)
  }
})
test("筛选按技术、行业、最少周数、门槛和资源取交集，词组兼容大小写和全半角", () => {
  const find = (opts: Partial<typeof initialFilters>) =>
    filterComputing(routes, { ...initialFilters, ...opts }).map((r) => r.item.id)
  assert.equal(find({}).length, 24)
  assert.deepEqual(find({ q: "Java" }), ["faculty-01", "contest-01", "mall-02"])
  assert.deepEqual(find({ q: "SpringBoot" }), ["faculty-01"])
  assert.deepEqual(find({ q: "js" }), find({ q: "JavaScript" }))
  assert.deepEqual(find({ q: "ＴＳ" }), find({ q: "TypeScript" }))
  assert.deepEqual(find({ q: "　ＰｏｓＴＧＲＥＳｑｌ  事务", industry: "campus" }), ["faculty-01"])
  assert.deepEqual(find({ track: "algorithm", weeks: 4, industry: "campus" }), ["study-room-01"])
  assert.deepEqual(find({ track: "graphics", basic: true }), ["travelee-02", "ar-02"])
  assert.deepEqual(find({ track: "graphics", level: 1 }), [])
  assert.deepEqual(find({ track: "data", q: "闭园", level: 1 }), ["flow-01"])
  assert.deepEqual(find({ weeks: 3 }), [])
  assert.deepEqual(find({ industry: "retail", q: "找不到的校园题目" }), [])
})
test("暂停原作、换名、移除或错配时不复用技术建议，重定向不能继承原引用", () => {
  const route = routes[0]
  const ref = referenceFor(route)
  for (const scenario of [
    "paused",
    "removed",
    "renamed",
    "different",
    "original",
    "field",
    "redirect",
  ]) {
    const snapshot = structuredClone(localCatalog)
    const w = snapshot.works.find((w) => w.id === ref.work)!
    const d = snapshot.directions.find((d) => d.id === ref.direction)!
    if (scenario === "paused") w.status = "paused"
    if (scenario === "removed") snapshot.works = snapshot.works.filter((x) => x !== w)
    if (scenario === "renamed") d.title += "新"
    if (scenario === "different") d.workIds = [routes.find((r) => r.work.id !== w.id)!.work.id]
    if (scenario === "original") w.original += "新"
    if (scenario === "field") w.field = "design"
    if (scenario === "redirect") w.url = "https://example.org/reissue"
    const current = computingRoutes(snapshot)
    assert.equal(findReference(current, ref), undefined, scenario)
    if (scenario !== "redirect") assert.ok(!current.some((r) => r.item.id === ref.direction))
  }
  assert.equal(computingRoutes({ works: [], directions: [], industries: [] }).length, 0)
})
test("自拟题目无需技术模板。换方向、选择或移除参照不覆盖学生输入，源自作品的方案保留出处", () => {
  assert.deepEqual(Object.keys(trackNames).sort(), Object.keys(guidance).sort())
  const original = patternBlueprint(routes[0])
  assert.equal(revise(original, { kind: "reading", value: null }), original)
  const self = ownBlueprint("自拟的 AI 问答评测", "ai")
  const attached = revise(self, { kind: "reading", value: referenceFor(routes[1]) })
  assert.deepEqual(attached.overview, self.overview)
  assert.equal(findReference(routes, attached.reading), routes[1])
  const switched = revise(attached, { kind: "track", value: "device" })
  assert.deepEqual(switched.cases, self.cases)
  assert.equal(switched.track, "device")
  assert.deepEqual(revise(switched, { kind: "reading", value: null }).overview, self.overview)
  assert.throws(() => blueprintSchema.parse({ ...original, reading: attached.reading }))
})
