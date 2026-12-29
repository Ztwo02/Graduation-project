import assert from "node:assert/strict"
import test from "node:test"
import probes from "../content/design-probes.json"
import { localCatalog } from "../web/lib/catalog"
import { computingRoutes, patternBlueprint, referenceFor } from "../web/lib/computing"
import { newExample, newFeature, ownBlueprint, trackNames, type Track } from "../web/lib/blueprint"
import { reviewBlueprint, type Finding } from "../web/lib/design-feedback"
import { patchDesign } from "../web/lib/design-changes"
import { comparisons } from "../web/lib/comparison-hints"
import { probeFor } from "../web/lib/design-probes"
import { changeShelf, emptyShelf, pendingSchema } from "../web/lib/shelf"
const routes = computingRoutes(localCatalog)
const seats = routes.find((r) => r.item.id === "study-room-01")!
function accepted(key: string, f: Finding) {
  const patch = structuredClone(f.patch!)
  if (patch.kind === "example") patch.value.id = crypto.randomUUID()
  return {
    type: "acceptReview",
    key,
    edit: { id: crypto.randomUUID(), source: "local", patch },
  } as const
}
test("24 条路线都有具体对照和第二功能的独立反例，采纳后复查并逐项撤回", () => {
  assert.deepEqual(routes.map((r) => r.item.id).sort(), Object.keys(probes).sort())
  assert.equal(new Set(Object.values(probes).map((p) => p.input)).size, 24)
  for (const r of routes) {
    const b = patternBlueprint(r)
    const copy = structuredClone(b)
    const findings = reviewBlueprint(b, r)
    assert.deepEqual(b, copy)
    const data = probeFor(b, r)!
    assert.equal(data.entry.feature, b.features[1].name)
    assert.equal(findings.length, 2, r.item.id)
    const [a, c] = findings
    assert.equal(a.patch?.kind, "text")
    assert.equal(c.patch?.kind, "example")
    const s = changeShelf(emptyShelf(), { type: "createDesign", value: b })
    const edits = findings.map((f) => accepted(b.key, f))
    const changed = pendingSchema.parse(edits).reduce(changeShelf, s)
    assert.equal(changed.designs[0].overview.difference, data.entry.difference)
    assert.equal(changed.designs[0].cases.at(-1)?.input, data.entry.input)
    assert.equal(changed.designs[0].cases.at(-1)?.feature, b.features[1].id)
    assert.equal(changed.designs[0].cases.at(-1)?.expected, data.entry.expected)
    assert.deepEqual(reviewBlueprint(changed.designs[0], r), [])
    assert.deepEqual(
      edits.reduce(
        (state, e) => changeShelf(state, { type: "undoReview", key: b.key, id: e.edit.id }),
        changed,
      ),
      s,
    )
  }
})
test("只有仍匹配当前公开原作、模块与约束时才使用特定例子", () => {
  for (const r of routes) {
    const b = patternBlueprint(r)
    assert.equal(probeFor(b), undefined)
    assert.equal(
      probeFor(
        b,
        routes.find((other) => other.item.id !== r.item.id),
      ),
      undefined,
    )
    for (const update of [
      { reading: b.origin, origin: undefined },
      { access: [] },
      { origin: { ...referenceFor(r), url: "https://example.org/new" } },
      { features: b.features.map((f) => ({ ...f, logic: "自拟的新条件" })) },
      { entities: b.entities.map((e) => ({ ...e, constraint: "自拟的新约束" })) },
      { track: "other" as const },
      { overview: { ...b.overview, contract: "新的输入与输出" } },
    ])
      assert.equal(probeFor({ ...b, ...update }, r), undefined)
  }
})
test("九种自拟方向各有对照办法，缺材料说明时提示按实际来源核对，不替学生写实测", () => {
  for (const track of Object.keys(trackNames) as Track[]) {
    const b = ownBlueprint("自己的实验", track)
    b.overview.audience = "在机房使用工具的同学"
    b.overview.goal = "在哪一步能缩短时间？"
    b.overview.difference = "提高效率"
    b.entities[0] = { ...b.entities[0], name: "条目", fields: "id", constraint: "编号唯一" }
    const rows = reviewBlueprint(b)
    const p = rows.find((x) => x.id === "difference")!
    assert.equal(p.check, comparisons[track][1])
    assert.ok(p.patch?.kind === "text" && p.patch.after === comparisons[track][0])
    assert.equal(
      rows.some((x) => x.id.startsWith("source-")),
      ["data", "search", "ai"].includes(track),
    )
    assert.equal(rows.filter((x) => x.part === "week").length, 1)
    assert.ok(rows.every((x) => x.problem && x.why && x.action && x.check))
  }
})
test("针对模糊预期、重复及矛盾，提示定位原字段。实际输出仍由学生自己记录", () => {
  const b = patternBlueprint(seats)
  b.cases[0].expected = "正常"
  const vague = reviewBlueprint(b, seats).find((i) => i.id.startsWith("expected-"))!
  assert.ok(vague.patch?.kind === "text")
  assert.equal(vague.patch.after, seats.pattern.features[0].expected)
  const fix = patchDesign(b, vague.patch)!
  const wording = structuredClone(fix)
  wording.cases[0].expected = "保留原预约，拒绝有重叠的申请。"
  assert.equal(
    reviewBlueprint(wording, seats).some((i) => i.id.startsWith("expected-")),
    false,
  )
  wording.cases[0].expected = "允许重叠预约。"
  assert.match(
    reviewBlueprint(wording, seats).find((i) => i.id.startsWith("expected-"))!.problem,
    /相反/,
  )
  fix.cases.push({ ...fix.cases[0], id: crypto.randomUUID(), expected: "放行" })
  const conflict = reviewBlueprint(fix, seats)[0]
  assert.match(conflict.problem, /用例1与用例5输入相同，预期却不同/)
  assert.match(conflict.why, /放行/)
  assert.match(conflict.why, /拒绝/)
  assert.ok(
    conflict.patch?.kind === "text" &&
      conflict.patch.target.group === "cases" &&
      conflict.patch.target.id === fix.cases.at(-1)?.id,
  )
  assert.equal(patchDesign(fix, conflict.patch), undefined)
  fix.cases.at(-1)!.expected = fix.cases[0].expected
  assert.match(reviewBlueprint(fix, seats)[0].problem, /重复/)
  fix.cases.push(newExample())
  assert.ok(reviewBlueprint(fix, seats).some((i) => i.id.startsWith("unpaired-")))
})
test("过多功能、工具、数据断点、交付物都可复查，规则不会将完成记录纳入改写", () => {
  const b = patternBlueprint(seats)
  b.overview.stack = "Vue + Redis + PostgreSQL + Go + 消息队列"
  b.overview.reason = "方便"
  b.features.push({ ...newFeature(), name: "看板" }, { ...newFeature(), name: "提醒" })
  b.access = []
  b.week[0].proof = "截图"
  const findings = reviewBlueprint(b, seats)
  for (const key of ["scope-", "many-tools", "reason", "access-", "week-"])
    assert.ok(findings.some((i) => i.id.startsWith(key)))
  const p = findings.find((i) => i.patch?.kind === "defer")!.patch!
  const less = patchDesign(b, p)!
  assert.equal(less.features.at(-1)!.priority, "later")
  assert.deepEqual(less.cases, b.cases)
  assert.equal(
    reviewBlueprint(less, seats).some((i) => i.id.startsWith("scope-")),
    false,
  )
  b.week[0].done = true
  assert.equal(
    reviewBlueprint(b, seats).some((i) => i.id.startsWith("week-")),
    false,
  )
})
