import assert from "node:assert/strict"
import test from "node:test"
import { localCatalog } from "../web/lib/catalog"
import { parseCatalog, published } from "../web/lib/model"

test("每个方向提供两个可区分的观察问题、动作和可替换的对象", () => {
  const all = localCatalog.directions.flatMap((d) => {
    assert.ok(d.studio && d.route, d.id)
    const { choices, subject, examples } = d.studio
    assert.ok(subject.endsWith("？"), d.id)
    assert.equal(new Set(examples).size, 2)
    for (const choice of choices) {
      assert.ok(choice.question.endsWith("？"))
      assert.ok(choice.action.length >= 25 && choice.action.endsWith("。"), d.id)
      assert.doesNotMatch(choice.action, /https?:|用户满意度提高|证明有效/)
      assert.ok(choice.followUp && choice.followUp.task.endsWith("。"), d.id)
      assert.ok(choice.followUp.proof.length >= 6, d.id)
    }
    return choices
  })
  assert.equal(all.length, 144)
  assert.equal(new Set(all.map((c) => c.followUp?.task)).size, all.length)
  assert.equal(new Set(all.map((c) => c.followUp?.proof)).size, all.length)
  for (const key of ["title", "question", "action"] as const)
    assert.equal(new Set(all.map((c) => c[key])).size, all.length)
})
test("旧快照继续可读，新增追问和方向一起校验和撤回", () => {
  const edit = structuredClone(localCatalog)
  const d = edit.directions[0]
  d.studio!.choices[1] = d.studio!.choices[0]
  assert.throws(() => parseCatalog(edit))
  for (const item of edit.directions) delete item.studio
  assert.equal(parseCatalog(edit).directions.length, 72)
  edit.works.find((w) => d.workIds.includes(w.id))!.status = "paused"
  assert.ok(!published(edit).directions.some((item) => item.id === d.id))
})
