import { z } from "zod"
export const pilotHeader =
  "code,field,path,completed,evidence,change,scope,verification,question,feedback,incident"
const yesNo = z.enum(["0", "1"])
const score = z.enum(["", "0", "1", "2"])
const schema = z.tuple([
  z.string().regex(/^[A-Z][0-9]{3}$/),
  z.enum(["software", "design", "research"]),
  z.enum(["manual", "rules", "model"]),
  yesNo,
  score,
  score,
  score,
  score,
  score,
  yesNo,
  yesNo,
])
export function summarizePilot(input: string) {
  const [head, ...lines] = input
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
  if (head !== pilotHeader) throw Error("请使用 pilot/records.example.csv 中的列顺序")
  const seen = new Set<string>()
  const summary = { total: 0, completed: 0, discussable: 0, feedback: 0, incidents: 0 }
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue
    const parsed = schema.safeParse(line.split(",").map((s) => s.trim()))
    if (!parsed.success)
      throw Error("第 " + (index + 2) + " 行格式有误。仅接受预定的代码、枚举和评分。")
    const [id, , , complete, a, b, c, d, e, feedback, incident] = parsed.data
    if (seen.has(id)) throw Error("第 " + (index + 2) + " 行编号重复")
    seen.add(id)
    summary.total++
    summary.completed += Number(complete)
    const scores = [a, b, c, d, e].map(Number)
    if (complete === "1" && scores.every((k) => k >= 1) && scores.reduce((n, k) => n + k, 0) >= 8)
      summary.discussable++
    summary.feedback += Number(feedback)
    summary.incidents += Number(incident)
  }
  return summary
}
