// Both providers receive the same two-field fixture. Fail closed if the
// server widens the excerpt, discloses a local ID or omits the target enum.
export function designReply(spec, input) {
  const turn = JSON.parse(typeof input === "string" ? input : input[0].text)
  const fields = ["用例1·输入与前置条件", "用例1·预期结果"]
  const note = spec.schema.properties.notes.items
  if (
    Object.keys(turn).sort().join() !== "fields,focus" ||
    turn.focus !== "测试覆盖" ||
    JSON.stringify(Object.keys(turn.fields)) !== JSON.stringify(fields) ||
    !turn.fields[fields[0]].startsWith("A 座已有") ||
    !spec.strict ||
    note.additionalProperties !== false ||
    JSON.stringify(note.properties.target.enum) !== JSON.stringify(fields) ||
    JSON.stringify(turn).includes("私人") ||
    /[0-9a-f]{8}-[0-9a-f]{4}-/u.test(JSON.stringify(turn))
  )
    throw Error("超出本次方案授权")
  if (turn.fields[fields[1]].includes("学生改")) return { notes: [] }
  if (turn.fields[fields[1]] !== "输出正常") throw Error("评审样本不符")
  return {
    notes: [
      {
        priority: "先改",
        target: fields[1],
        evidence: "输出正常",
        problem: "模拟评审 · 没有说明预约重叠时该返回什么",
        why: "允许和拒绝都可能看起来正常，无法用这条用例判断冲突检测是否正确。",
        suggestion: "应拒绝这次预约，返回冲突的预约编号，并保持原预约不变。",
        check: "将新预约的开始时间改为十点，对照相接和重叠两种情况的返回值。",
      },
      {
        priority: "再完善",
        target: fields[0],
        evidence: "A 座已有",
        problem: "模拟评审 · 原预约的状态不明确",
        why: "取消的预约是否占用座位会改变预期结果。",
        suggestion: "A 座已有有效预约甲，时段为九点到十点。申请同座九点半到十点半。",
        check: "只将甲改为已取消，再看新预约是否可以提交。",
      },
    ],
  }
}
