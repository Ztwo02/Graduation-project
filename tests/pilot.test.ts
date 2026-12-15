import { test } from "node:test"
import assert from "node:assert/strict"
import { summarizePilot, pilotHeader } from "../pilot/summary"
test("试点未完成不丢出分母，空数据没有伪结果，实际交流单独计数", () => {
  assert.equal(summarizePilot(pilotHeader).total, 0)
  const stats = summarizePilot(
    [
      pilotHeader,
      "T001,design,manual,1,2,2,1,2,1,1,0",
      "T002,research,rules,0,,,,,,0,0",
      "T003,software,model,1,0,2,2,2,2,1,1",
    ].join("\n"),
  )
  assert.deepEqual(stats, { total: 3, completed: 2, discussable: 1, feedback: 2, incidents: 1 })
})
test("试点统计拒绝重复编号和不在字段范围内的文本", () => {
  const line = "A061,design,manual,1,2,2,1,2,1,1,0"
  assert.throws(() => summarizePilot([pilotHeader, line, line].join("\n")), /重复/)
  assert.throws(
    () => summarizePilot([pilotHeader, line.replace("manual", "name@example.org")].join("\n")),
    /格式/,
  )
})
