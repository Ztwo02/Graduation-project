import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { matchDirections } from "../web/lib/match"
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
for (const [field, industry, a, b, c, answers, third] of groups) {
  for (const [index, [name, limits]] of cases.entries()) {
    test([field, industry, name].join(" / "), () => {
      const result = matchDirections(localCatalog, { field, industry, ...limits })
      const expected = { a: [a], b: [b], "+": [a, b], "-": [] }[answers[index]]
      assert.ok(expected)
      assert.deepEqual(
        new Set(result.map((d) => d.workIds[0])),
        new Set([...expected, ...(third[index] === "c" ? [c] : [])]),
      )
      assert.ok(result.length <= 3)
      assert.equal(new Set(result.map((d) => d.id)).size, result.length)
      for (const d of result) {
        assert.ok([a, b, c].some((id) => id === d.workIds[0]))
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
