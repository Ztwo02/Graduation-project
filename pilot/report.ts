import { readFile } from "node:fs/promises"
import { summarizePilot } from "./summary"
async function report() {
  const s = summarizePilot(await readFile(process.argv[2] || "pilot/records.example.csv", "utf8"))
  if (!s.total) {
    console.log("没有试点记录。当前仅有空模板。")
    return
  }
  const value = (x: number) => x + " / " + s.total + "（" + ((100 * x) / s.total).toFixed(1) + "%）"
  console.table({
    完成流程: value(s.completed),
    导师判断可讨论: value(s.discussable),
    获得实际反馈: value(s.feedback),
    严重事件场次: s.incidents,
  })
  if (s.incidents) console.warn("有严重事件记录，请暂停相关环节并核查。")
}
report().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
