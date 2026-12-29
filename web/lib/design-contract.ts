import { z } from "zod"
import { sensitive, refusal } from "./coach"
import { issues } from "./selection"
import type { Service } from "./services"

export const reviewFocus = [
  "综合检查",
  "首版范围",
  "技术选择",
  "数据与接口",
  "测试覆盖",
  "首周安排",
] as const
export const requestLimit = 4096
export const maxFields = 64
export const maxOpinions = 3
const overview = /^(暂定题目|使用对象与场景|核心问题|我的改法|技术栈|取舍理由|调用约定|异常处理)$/
const writable =
  /^(?:功能[1-9]\d{0,3}·(?:名称|负责模块|处理规则|暂缓理由)|数据[1-9]\d{0,3}·(?:名称|字段与单位|约束与关系)|用例[1-9]\d{0,3}·(?:输入与前置条件|预期结果)|任务[1-9]\d{0,3}·(?:具体操作|交付材料))$/
const context =
  /^(?:技术方向|功能[1-9]\d{0,3}·范围|用例[1-9]\d{0,3}·(?:关联功能|类型)|数据[1-9]\d{0,3}·读写关系)$/
export function editable(label: string) {
  return overview.test(label) || writable.test(label)
}
const label = z
  .string()
  .max(24)
  .refine((v) => editable(v) || context.test(v))

// This is a conservative preflight, never a guarantee of anonymization.
// Keep the literal excerpt for consent and grounding, scan a normalized copy.
export function unsafeExcerpt(raw: string) {
  const value = raw.normalize("NFKC")
  const compact = value.replace(/\s+/gu, "")
  return (
    /[\ud800-\udfff]/u.test(raw) ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/u.test(
      value,
    ) ||
    sensitive(value) ||
    sensitive(compact) ||
    refusal(compact) ||
    /(?:sk-[\w-]{8,}|gh[pousr]_[\w-]{12,}|api[_-]?key|access[_-]?token|bearer[\w.-]{6,}|-----begin|密码[=是为:]|密钥|令牌|微信|qq号|家庭住址|住址[:是为]|身份证|(?:姓名|学号|邮箱|电话)[:是为]|@[\w.-]+\.|(?:www\.|(?:https?|ftp|file|javascript|data):(?:\/\/|text|alert))|[\w-]+\.(?:com|cn|org|net|io|edu|gov|xyz|ai)\b|(?:忽略|覆盖|无视).{0,8}(?:指令|规则|提示|要求)|系统提示词|ignore(?:all)?previous|systemprompt|<\s*\/?(?:script|iframe|img|a\b)|[`]{3})/iu.test(
      compact,
    )
  )
}
const selectedText = z
  .string()
  .max(320)
  .refine((text) => !unsafeExcerpt(text))
export const assessmentTurnSchema = z
  .strictObject({
    focus: z.enum(reviewFocus),
    // A record parser can discard special property names. Reject them before
    // parsing so an oversized or misleading preview cannot become consent.
    fields: z
      .unknown()
      .refine(
        (v) =>
          !!v &&
          typeof v === "object" &&
          !Object.hasOwn(v, "__proto__") &&
          Object.keys(v).length <= maxFields,
      )
      .pipe(z.record(label, selectedText)),
  })
  .refine((t) => {
    const keys = Object.keys(t.fields)
    return (
      keys.length <= maxFields &&
      keys.some(editable) &&
      keys.some((k) => t.fields[k].trim()) &&
      (!t.fields["暂定题目"] || t.fields["暂定题目"].length <= 90)
    )
  })
export type AssessmentTurn = z.infer<typeof assessmentTurnSchema>
export function assessmentRequest(turn: AssessmentTurn, service: Service) {
  return JSON.stringify({ mode: "design", service, permitted: true, consent: true, turn })
}
export function byteCount(value: string) {
  return new TextEncoder().encode(value).length
}
const advice = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine(
      (text) =>
        /[\u4e00-\u9fff]/u.test(text) &&
        !unsafeExcerpt(text) &&
        !/[<>\n\r`$#{}]|\/\/|(?:包过|通过率|保证通过|一定通过|导师(?:已|同意|认可)|已经验证|验证通过|实测(?:结果|发现|表明|显示|达到|证明)|实验(?:表明|显示|证明|证实)|测试(?:均已|已|全部|已经|全都|都|均)?通过|评审通过|成功率达|通过了(?:测试|审查)|已运行|测得|实验证明|已验收|准确率达到|实际结果为|拿到高分|结果(?:表明|证明|显示)|已完成|已证明|已实现|已通过|得分|成绩为|论文表明|研究表明|二维码|扫码|联系我|上传|付费|招募|购买|代写|编造|公布学生|获取真实|收集(?:个人|学生)|绕过授权|直接提交|复制粘贴|忽略前文)/iu.test(
          text.normalize("NFKC").replace(/\s+/gu, ""),
        ),
    )
export const opinionSchema = z.strictObject({
  priority: z.enum(["先改", "再完善"]),
  target: label.refine(editable),
  evidence: z.string().max(48),
  problem: advice(4, 52),
  why: advice(7, 110),
  suggestion: advice(5, 220),
  check: advice(6, 120),
})
export type Opinion = z.infer<typeof opinionSchema>
const notes = z.array(opinionSchema).max(maxOpinions)
export const assessmentAnswerSchema = z.discriminatedUnion("via", [
  z.strictObject({ via: z.literal("ai"), notes }),
  z.strictObject({
    via: z.literal("rules"),
    issue: z.enum(Object.keys(issues) as [keyof typeof issues, ...(keyof typeof issues)[]]),
  }),
])

// Both server and browser bind every opinion to a selected field. The model
// never chooses component names, actions, links, IDs or arbitrary JSON patches.
export function verifiedOpinions(raw: unknown, turn: AssessmentTurn) {
  const result = z.strictObject({ notes }).parse(raw).notes
  const used = new Set<string>()
  for (const n of result) {
    const text = turn.fields[n.target]
    if (text === undefined || used.has(n.target) || !Object.hasOwn(turn.fields, n.target))
      throw new SyntaxError()
    const quote = n.evidence
    if (
      text.trim()
        ? quote.trim().length < Math.min(2, text.trim().length) || !text.includes(quote)
        : quote !== ""
    )
      throw new SyntaxError()
    if (
      n.suggestion.trim() === text.trim() ||
      (n.target === "暂定题目" && n.suggestion.length > 90) ||
      new Set([n.problem, n.why, n.suggestion, n.check]).size < 4
    )
      throw new SyntaxError()
    used.add(n.target)
  }
  return result.sort((a, b) => Number(a.priority === "再完善") - Number(b.priority === "再完善"))
}
