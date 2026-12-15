import { test } from "node:test"
import assert from "node:assert/strict"
import { dialogues, mismatch } from "../evals/dialogues"
import { mergeInput, refusal, sensitive } from "../web/lib/coach"
import { constraintsSchema, fields } from "../web/lib/model"

test("三类专业各十条口语样例都有独立答案且无个人资料", () => {
  assert.equal(new Set(dialogues.map((item) => item.text)).size, 30)
  for (const field of Object.keys(fields))
    assert.equal(dialogues.filter((d) => d.expected.field === field).length, 10)
  for (const { text, expected } of dialogues) {
    assert.ok(!sensitive(text) && !refusal(text))
    constraintsSchema.parse(expected)
  }
  assert.deepEqual(
    mismatch({ weeks: 3, excluded: ["people"] }, { weeks: 8, excluded: ["venue"] }),
    ["weeks", "excluded"],
  )
})
test("口语样例在本地提取后给出与预期一致的确认条件", () => {
  const errors = dialogues.flatMap(({ text, expected, id }) => {
    const actual = mergeInput({}, text)
    const wrong = mismatch(actual, expected)
    return wrong.length ? [{ id, wrong, actual }] : []
  })
  assert.deepEqual(errors, [])
})
