import test from "node:test"
import assert from "node:assert/strict"
import { mentoringCases } from "./mentor-cases"
import { localCatalog } from "../web/lib/catalog"
import { fromMessage, planLesson, rankPaths } from "../web/lib/planner"
import { conflicts } from "../web/lib/match"
import { shortlist } from "../web/lib/mentoring"
import { rehearsalFor } from "../web/lib/rehearsals"
import { checkDraft } from "../web/lib/pdf-validate"

for (const [id, focus, interest, subject, aim] of mentoringCases) {
  test("定制方案 · " + id + " · " + subject, () => {
    const profile = fromMessage(interest)
    const choices = rankPaths(localCatalog, profile)
    const first = choices[0]
    assert.equal(first.item.id, id)
    assert.equal(first.focus, focus)
    assert.ok(first.topic && first.why.includes(first.topic))
    for (const pick of choices)
      assert.deepEqual(conflicts(localCatalog, pick.item, profile.conditions), [])
    const one = shortlist(localCatalog, { stage: "select", profile })
    assert.ok(one.length > 0 && one.length <= 6)
    const two = shortlist(localCatalog, {
      stage: "refine",
      profile,
      id,
      focus,
      subject,
      answer: aim,
    })
    assert.deepEqual(
      two.map((x) => x.item.id),
      [id],
    )
    const plan = planLesson(localCatalog, id, profile, { focus, subject, aim })
    assert.ok(plan.draft.title.includes(subject))
    assert.ok(plan.draft.difference.includes(aim))
    assert.ok(!JSON.stringify(plan).includes(interest))
    assert.ok(plan.timeline.length <= profile.conditions.weeks)
    assert.ok(rehearsalFor(first.item.studio.choices[focus].title))
    assert.deepEqual(checkDraft(plan.draft), [])
  })
}
