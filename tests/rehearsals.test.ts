import assert from "node:assert/strict"
import test from "node:test"
import entries from "../content/rehearsals.json"
import { localCatalog } from "../web/lib/catalog"
import { rehearsalFor, blankSheet } from "../web/lib/rehearsals"
import { planLesson, toProfile } from "../web/lib/planner"

test("每个可选问题都有专属情境、反馈和可以拿给导师看的第一份材料", () => {
  const used = new Set<string>()
  const scenes = new Set<string>()
  const answers = new Set<number>()
  for (const d of localCatalog.directions) {
    const p = toProfile(
      { weeks: d.weeks[0], budget: d.cost, teamSize: d.teamSize, excluded: [] },
      d.id,
    )
    for (const focus of [0, 1] as const) {
      const { title, proof } = d.studio!.choices[focus]
      const task = rehearsalFor(title)
      assert.ok(task, title)
      assert.ok(!used.has(title) && !scenes.has(task.scene))
      assert.ok(task.scene.endsWith("？"), title)
      assert.ok(task.columns.length >= 4 && task.columns.length <= 9)
      assert.equal(new Set(task.columns).size, task.columns.length)
      const sheet = blankSheet(title)
      assert.equal(sheet, "\uFEFF" + task.columns.join(",") + "\r\n")
      assert.doesNotMatch(sheet!, /[=+@-]/u)
      assert.equal(new Set(task.options).size, 2)
      assert.ok(task.options.includes(task.answer))
      assert.ok(task.explain.length >= 20, title)
      assert.ok(proof && proof.length >= 8)
      const plan = planLesson(localCatalog, d.id, p, {
        subject: d.studio!.examples[0],
        focus,
        aim: "",
      })
      assert.equal(plan.timeline[0].proof, proof)
      assert.ok(!JSON.stringify(plan).includes(task.scene))
      answers.add(task.options.indexOf(task.answer))
      used.add(title)
      scenes.add(task.scene)
    }
  }
  assert.equal(used.size, 144)
  assert.deepEqual(used, new Set(Object.keys(entries)))
  assert.equal(answers.size, 2)
  assert.equal(rehearsalFor("新方向"), undefined)
})
