import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { matchDirections } from "../web/lib/match"
import type { Constraints } from "../web/lib/model"

// Nine cross-sections, each with ten distinct student constraints.
// An independent, hand-labelled answer key prevents passing by returning nothing.
// a/b = only the first/second work, + = both, - = neither. One symbol per case.
const groups = [
  ["software", "campus", "view-campus", "contest", "+-+++++--+"],
  ["software", "culture", "virtual-museum", "ar", "+-a+++aaa+"],
  ["software", "retail", "camera", "market", "+-b++++--+"],
  ["design", "campus", "campus-map", "tour-3d", "+-a++baaab"],
  ["design", "culture", "xiangbo", "tiger", "+-+++++--+"],
  ["design", "retail", "pear", "herbal", "+-+-+++a-+"],
  ["research", "campus", "union", "lunch", "+-++-a+a-a"],
  ["research", "culture", "travel", "exhibits", "+-aa-a+--a"],
  ["research", "retail", "reviews", "packaging", "+-++b++bb+"],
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
for (const [field, industry, a, b, answers] of groups) {
  for (const [index, [name, limits]] of cases.entries()) {
    test([field, industry, name].join(" / "), () => {
      const result = matchDirections(localCatalog, { field, industry, ...limits })
      const expected = { a: [a], b: [b], "+": [a, b], "-": [] }[answers[index]]
      assert.ok(expected)
      assert.deepEqual(new Set(result.map((d) => d.workIds[0])), new Set(expected))
      assert.ok(result.length <= 3)
      assert.equal(new Set(result.map((d) => d.id)).size, result.length)
      for (const d of result) {
        assert.ok([a, b].some((id) => id === d.workIds[0]))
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
