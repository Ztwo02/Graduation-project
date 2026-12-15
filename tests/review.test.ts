import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { guideFor, nextCheck } from "../web/lib/review"
import { outcomeSchema } from "../web/lib/notebook"
import entries from "../content/reviews.json"

test("每道题都有配套的控制条件、反例、推断边界与导师问题", () => {
  const seen = new Set<string>()
  for (const d of localCatalog.directions) {
    for (const index of [0, 1] as const) {
      const choice = d.studio!.choices[index]
      const guide = guideFor(d, index)
      assert.ok(guide, choice.title)
      assert.ok(!seen.has(choice.title))
      seen.add(choice.title)
      for (const [key, value] of [
        ["keep", guide.keep],
        ["probe", guide.probe],
        ["limit", guide.limit],
        ["ask", guide.ask],
      ]) {
        assert.ok(value.length >= 5 && value.length <= 75, choice.title + " " + key)
        assert.doesNotMatch(value, /https?|[<>\n]/)
      }
      assert.ok(guide.ask.endsWith("？"))
      assert.equal(nextCheck(d, index, "expected")?.task, guide.probe)
      assert.ok(nextCheck(d, index, "different")?.task.includes(guide.keep))
      assert.ok(nextCheck(d, index, "unsure")?.task.includes(choice.proof!))
      assert.match(nextCheck(d, index, "blocked")!.task, /标明模拟/)
      assert.equal(new Set(outcomeSchema.options.map((s) => nextCheck(d, index, s)?.task)).size, 4)
    }
  }
  assert.equal(seen.size, 144)
  assert.deepEqual(seen, new Set(Object.keys(entries)))
  for (const k of ["keep", "probe", "limit", "ask"] as const)
    assert.equal(new Set(Object.values(entries).map((x) => x[k])).size, seen.size)
})

test("旧目录、改题或对调顺序时不套用旧复盘提示", () => {
  const d = structuredClone(localCatalog.directions[0])
  assert.equal(guideFor({ ...d, studio: undefined }, 0), undefined)
  assert.equal(guideFor({ ...d, id: "wrong-id" }, 0), undefined)
  d.studio!.choices[0].question = "已改变的问题？"
  assert.equal(nextCheck(d, 0, "expected"), undefined)
  d.studio!.choices.reverse()
  assert.equal(guideFor(d, 0), undefined)
})
