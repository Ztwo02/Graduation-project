import { z } from "zod"
import type { Trial } from "./notebook"
import { sensitive, refusal } from "./coach"
import type { Project } from "./projects"

export const reportFields = ["change", "before", "after", "limit", "next", "ask"] as const
export type ReportField = (typeof reportFields)[number]
export const fieldLimits = {
  change: 90,
  before: 120,
  after: 120,
  limit: 90,
  next: 90,
  ask: 86,
} as const
export const reportSchema = z.strictObject({
  change: z.string().max(fieldLimits.change),
  before: z.string().max(fieldLimits.before),
  after: z.string().max(fieldLimits.after),
  limit: z.string().max(fieldLimits.limit),
  next: z.string().max(fieldLimits.next),
  ask: z.string().max(fieldLimits.ask),
})
export type Report = z.infer<typeof reportSchema>
export const emptyReport = (): Report => ({
  change: "",
  before: "",
  after: "",
  limit: "",
  next: "",
  ask: "",
})
export const pairSchema = z
  .tuple([z.int().positive(), z.int().positive()])
  .refine(([a, b]) => a < b)
export type Pair = z.infer<typeof pairSchema>
export const pairKey = ([a, b]: Pair) => a + "-" + b
export function compareTrials(left: Trial, right: Trial) {
  const [first, second] = left.no < right.no ? [left, right] : [right, left]
  const pair = pairSchema.parse([first.no, second.no])
  return { pair, first, second }
}

export const reportEdit = z
  .strictObject({
    kind: z.literal("report"),
    pair: pairSchema,
    field: z.enum(reportFields),
    value: z.string(),
  })
  .refine(({ field, value }) => value.length <= fieldLimits[field])

export function reportLabels([a, b]: Pair) {
  return {
    change: "这次改变了什么",
    before: "第 " + a + " 次观察",
    after: "第 " + b + " 次观察",
    limit: "还不能说明什么",
    next: "下一步怎么做",
    ask: "请导师确认",
  }
}
export function cleanLine(s: string) {
  return s.replace(/\s+/gu, " ").trim()
}

export function sameReport(a: Report | undefined, b: Report) {
  return !!a && reportFields.every((k) => a[k] === b[k])
}
export function checkReport(pair: Pair, report: Report) {
  const labels = reportLabels(pair)
  for (const k of reportFields) {
    const s = cleanLine(report[k])
    if (!s) return "请补充「" + labels[k] + "」。"
    if (report[k].length > fieldLimits[k])
      return "请将「" + labels[k] + "」精简到 " + fieldLimits[k] + " 字以内。"
    if (sensitive(s) || refusal(s) || /sk-[\w-]{8,}|(?:api[_ -]?key|密钥|令牌)[\s=:：]/i.test(s))
      return "请从「" + labels[k] + "」中移除联系方式、私密信息、链接或不当请求。"
  }
}

// The PDF boundary has no access to whole projects, trial notes or mentor feedback.
export type Debrief = {
  target: Pick<Project, "direction" | "choice" | "action" | "aided"> & {
    subject: string
    focus: 0 | 1
  }
  pair: Pair
  report: Report
}
export function prepareDebrief(project: Project, pair: Pair, report: Report): Debrief {
  const {
    direction,
    choice,
    action,
    aided,
    decision: { subject, focus },
  } = project
  return {
    target: { direction, choice, action, aided, subject, focus },
    pair: pairSchema.parse(pair),
    report: reportSchema.parse(report),
  }
}
