import test from "node:test"
import assert from "node:assert/strict"
import { designCase, designCases } from "./design-cases"
import {
  assessmentRequest,
  assessmentTurnSchema,
  byteCount,
  reviewFocus,
  requestLimit,
} from "../web/lib/design-contract"
import { excerpts } from "../web/lib/design-excerpts"
import { patternBlueprint, computingRoutes } from "../web/lib/computing"
import { published } from "../web/lib/model"
import { localCatalog } from "../web/lib/catalog"

test("试评覆盖所有评审重点，仅允许显式指定一个合成案例，无法附带自由文本或批量调用", () => {
  assert.equal(designCase([])?.live, false)
  for (const args of [
    ["--live"],
    ["--live", "all"],
    ["overlap", "--live"],
    ["--live", "overlap", "额外内容"],
    ["overlap", "units"],
    ["我的毕业设计"],
  ])
    assert.equal(designCase(args), undefined)
  assert.deepEqual(new Set(designCases.map((c) => c.turn.focus)), new Set(reviewFocus))
  assert.equal(new Set(designCases.map((c) => c.id)).size, designCases.length)
})
const legal = new Set(
  excerpts(patternBlueprint(computingRoutes(published(localCatalog))[0])).map((e) => e.label),
)
for (const sample of designCases)
  test("学生可选的真实字段，教研判断标准留在本机 · " + sample.id, () => {
    const turn = assessmentTurnSchema.parse(sample.turn)
    assert.deepEqual(designCase([sample.id]), { ...sample, live: false })
    assert.deepEqual(designCase(["--live", sample.id]), { ...sample, live: true })
    assert.ok(Object.keys(turn.fields).every((k) => legal.has(k)))
    for (const service of ["openai", "qwen"] as const) {
      const request = assessmentRequest(turn, service)
      assert.ok(!request.includes(sample.criterion))
      assert.ok(byteCount(request) < requestLimit)
      assert.deepEqual(JSON.parse(request).turn, turn)
    }
  })
