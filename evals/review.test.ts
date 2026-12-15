import test from "node:test"
import assert from "node:assert/strict"
import { localCatalog } from "../web/lib/catalog"
import { reviewTurnSchema } from "../web/lib/mentoring"
import { published } from "../web/lib/model"
import { guideFor, nextCheck } from "../web/lib/review"
import { reviewCase, reviewCases } from "./review-cases"
import { fieldLimits } from "../web/lib/debrief"
import { outcomeSchema } from "../web/lib/notebook"

test("复盘演练只运行一条预设用例，未明确选择时离线", () => {
  assert.equal(reviewCase([])?.live, false)
  for (const args of [
    ["--live"],
    ["--live", "study-room-01"],
    ["--live", "study-room-01", "different", "附带原始笔记"],
    ["study-room-01", "--live"],
    ["missing", "expected"],
    ["--live", "study-room-01", "我的问题"],
  ])
    assert.equal(reviewCase(args), undefined)
  assert.equal(new Set(reviewCases.map((v) => v.id + "-" + v.outcome)).size, 12)
  for (const turn of reviewCases)
    assert.deepEqual(reviewCase(["--live", turn.id, turn.outcome]), {
      live: true,
      turn: reviewTurnSchema.parse(turn),
    })
})
for (const status of outcomeSchema.options) {
  test("所有题目的复查动作、限制与导师问题可以直接使用 · " + status, () => {
    let count = 0
    for (const d of published(localCatalog).directions)
      for (const focus of [0, 1] as const) {
        const guide = guideFor(d, focus)
        const hint = nextCheck(d, focus, status)
        assert.ok(guide && hint)
        assert.ok(
          hint.task.length <= 180 && hint.proof.length > 2 && !/undefined|NaN/.test(hint.task),
        )
        assert.ok(hint.ask.endsWith("？") && hint.ask.length <= fieldLimits.ask)
        assert.ok(guide.limit.length <= fieldLimits.limit)
        if (status === "blocked") {
          assert.match(hint.ask, /模拟/)
          assert.ok(hint.ask.includes(d.studio!.choices[focus].title))
        }
        count++
      }
    assert.equal(count, 144)
  })
}
