import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { matchDirections, candidateDirections } from "../web/lib/match"
import type { Constraints } from "../web/lib/model"

// Nine cross-sections, each with ten distinct student constraints.
// An independent, hand-labelled answer key prevents passing by returning nothing.
// a/b = only the first/second work, + = both, - = neither.
// c = the third work, an independent four-week option. One symbol per case.
const groups = [
  ["software", "campus", "view-campus", "contest", "study-room", "+-+++++--+", "c-cccccccc"],
  ["software", "culture", "virtual-museum", "ar", "flow", "+-a+++aaa+", "c-cccccccc"],
  ["software", "retail", "camera", "market", "eshop", "+-b++++--+", "c-cccccccc"],
  ["design", "campus", "campus-map", "tour-3d", "campus-print", "+-a++baaab", "c-cccccccc"],
  ["design", "culture", "xiangbo", "tiger", "weave", "+-+++++--+", "c-cccccccc"],
  ["design", "retail", "pear", "herbal", "coffee", "+-+-+++a-+", "c-cccccccc"],
  ["research", "campus", "union", "lunch", "enrollment", "+-++-a+a-a", "c-cccccccc"],
  ["research", "culture", "travel", "exhibits", "city-walk", "+-aa-a+--a", "c-cccccccc"],
  ["research", "retail", "reviews", "packaging", "returns", "+-++b++bb+", "c-cccccccc"],
] as const
const cases: [string, Constraints][] = [
  ["充足时间", { weeks: 16 }],
  ["仅一周", { weeks: 1 }],
  ["六周", { weeks: 6 }],
  ["零预算", { budget: 0 }],
  ["不访谈", { excluded: ["people"] }],
  ["不能到现场", { excluded: ["venue"] }],
  ["无企业数据、无特殊硬件", { excluded: ["company", "device"] }],
  ["入门", { level: 1 }],
  ["个人零经费，四周", { budget: 0, weeks: 4, teamSize: 1 }],
  ["无法外出，只有八周", { weeks: 8, excluded: ["venue"], teamSize: 1 }],
]
// Keep the handwritten 0.2 answer key. Check all eight current directions
// independently before testing the three suggestions shown to the student.
for (const [field, industry, a, b, c, answers, third] of groups) {
  const legacy = {
    ...localCatalog,
    directions: localCatalog.directions.filter((d) => [a, b, c].some((id) => d.id === id + "-01")),
  }
  const works = localCatalog.works.filter(
    (w) => w.field === field && w.industry === industry && w.status === "published",
  )
  assert.equal(works.length, 4)
  for (const [index, [name, limits]] of cases.entries()) {
    test([field, industry, name].join(" / "), () => {
      const profile = { field, industry, ...limits }
      const historic = matchDirections(legacy, profile)
      const expected = { a: [a], b: [b], "+": [a, b], "-": [] }[answers[index]]
      assert.ok(expected)
      assert.deepEqual(
        new Set(historic.map((d) => d.workIds[0])),
        new Set([...expected, ...(third[index] === "c" ? [c] : [])]),
      )
      const allowed = localCatalog.directions.filter(
        (d) =>
          works.some((w) => w.id === d.workIds[0]) &&
          d.workIds.every((id) =>
            localCatalog.works.some((w) => w.id === id && w.status === "published"),
          ) &&
          d.weeks[0] <= (limits.weeks ?? Infinity) &&
          d.cost <= (limits.budget ?? Infinity) &&
          d.level <= (limits.level ?? 3) &&
          d.teamSize <= (limits.teamSize ?? Infinity) &&
          d.resources.every((r) => !limits.excluded?.includes(r)),
      )
      const candidates = candidateDirections(localCatalog, profile)
      assert.equal(candidates.length, allowed.length)
      assert.deepEqual(new Set(candidates.map((d) => d.id)), new Set(allowed.map((d) => d.id)))
      const result = matchDirections(localCatalog, profile)
      assert.deepEqual(result, candidates.slice(0, 3))
      assert.equal(
        new Set(result.map((d) => d.workIds[0])).size,
        Math.min(3, new Set(allowed.map((d) => d.workIds[0])).size),
      )
      assert.ok(result.length <= 3)
      assert.equal(new Set(result.map((d) => d.id)).size, result.length)
      for (const d of result) {
        assert.ok(works.some((w) => w.id === d.workIds[0]))
        assert.ok(d.weeks[0] <= (limits.weeks ?? Infinity))
        assert.ok(d.cost <= (limits.budget ?? Infinity))
        assert.ok(d.level <= (limits.level ?? 3))
        assert.ok(d.teamSize <= (limits.teamSize ?? Infinity))
        assert.ok(!d.resources.some((r) => limits.excluded?.includes(r)))
        assert.ok(
          d.workIds.every((id) =>
            localCatalog.works.some((w) => w.id === id && w.status === "published"),
          ),
        )
      }
    })
  }
}
