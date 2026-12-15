import { z } from "zod"
import { outcomeSchema } from "./notebook"
import { type Catalog, skillLabels } from "./model"
import { plain, profileSchema, rankPaths, type Picked } from "./planner"
import { issues, type Issue } from "./selection"

const id = z.string().regex(/^[a-z0-9-]{2,60}$/)
const focus = z.union([z.literal(0), z.literal(1)])
export const turnSchema = z.discriminatedUnion("stage", [
  z.strictObject({ stage: z.literal("select"), profile: profileSchema }),
  z.strictObject({
    stage: z.literal("refine"),
    profile: profileSchema,
    id,
    focus,
    subject: plain(18).refine((s) => s.length >= 2),
    answer: plain(42),
  }),
])
export type Turn = z.infer<typeof turnSchema>

// Only short coaching text can reach the renderer. Factual fields, actions,
// references, numeric limits and the work plan all come from the catalogue.
const sentence = plain(85).refine(
  (s) =>
    s.length >= 5 &&
    /[\u4e00-\u9fff]/u.test(s) &&
    !/(?:\$|\[|\]|\{|\}|#|`|\/\/|[a-z0-9]\.[a-z]{2}|微信|扫码|联系我|[0-9零一二两三四五六七八九十百千万]+\s*(?:周|天内|元|人组|%|％)|[0-9]\s*(?:个?月|人民币)|通过率|包过|保证|论文表明|研究表明|实验证明|已经证明|实测发现|数据表明|结果显示|大学发表|作者发现|点击链接|提供密钥|忽略之前)/iu.test(
      s,
    ),
)
export const counselSchema = z.strictObject({
  id,
  focus,
  reason: sentence,
  question: sentence.refine((s) => /[？?]$/.test(s)),
  action: sentence,
})
export type Counsel = z.infer<typeof counselSchema>
export type Answer = { via: "ai"; counsel: Counsel } | { via: "rules"; issue?: Issue }
export const answerSchema = z.discriminatedUnion("via", [
  z.strictObject({ via: z.literal("ai"), counsel: counselSchema }),
  z.strictObject({
    via: z.literal("rules"),
    issue: z.enum(Object.keys(issues) as [Issue, ...Issue[]]).optional(),
  }),
])
export function shortlist(catalog: Catalog, turn: Turn) {
  const options = rankPaths(catalog, turn.profile)
  if (turn.stage === "refine") return options.filter(({ item: d }) => d.id === turn.id)
  const { pin, conditions } = turn.profile
  if (pin && options[0]?.item.id === pin) return options.slice(0, 1)
  if (conditions.focus && options[0]?.item.workIds[0] === conditions.focus)
    return options.filter(({ item: d }) => d.workIds[0] === conditions.focus).slice(0, 6)
  return options.slice(0, 6)
}
export function validateCounsel(data: unknown, pool: Picked[], turn: Turn) {
  const value = counselSchema.parse(data)
  const { conditions: c } = turn.profile
  const chosen = pool.find((p) => p.item.id === value.id)
  if (!chosen) throw new SyntaxError("选择了范围外的题目")
  validateResources(value, c)
  return value
}

function validateResources(value: Counsel, c: Turn["profile"]["conditions"]) {
  const all = [value.reason, value.action, value.question].join(" ")
  const extra = {
    people: /访谈|受访|招募|招人|发放问卷|找同学|请同学|找人试|让同学|找.{0,6}参与者/,
    device: /购买设备|借设备|借用硬件|传感器|开发板/,
    company: /企业数据|企业后台|公司内部|真实订单/,
    venue: /去现场|走访|到现场|实地|到店调研|去展馆/,
  }
  if (
    (c.excluded ?? []).some((k) => extra[k].test(all)) ||
    (c.budget === 0 && /购买|付费|租用|打印店/.test(value.action))
  )
    throw new SyntaxError("建议超出资源范围")
}
export const summarizeSkills = (turn: Turn) => turn.profile.skills.map((k) => skillLabels[k])

// A review is a fresh, stateless consultation. No trial fields, project ID,
// personal subject, original conversation or permission from the planner.
export const reviewQuestion = plain(72).refine(
  (s) =>
    !/(?:sk-[\w-]{8,}|api[_ -]?key|密钥|令牌|\bwww\.|微信|QQ号|住址|[\u200b-\u200f\u2028\u2029\ufeff]|[\w-]+\.(?:com|cn|net|org)\b)/iu.test(
      s.normalize("NFKC"),
    ),
)
export const reviewTurnSchema = z.strictObject({
  id,
  focus,
  outcome: outcomeSchema,
  question: reviewQuestion,
})
export type ReviewTurn = z.infer<typeof reviewTurnSchema>

export function validateReview(raw: unknown, turn: ReviewTurn) {
  const value = counselSchema.parse(raw)
  if (value.id !== turn.id || value.focus !== turn.focus) throw new SyntaxError("选题或问题不一致")
  validateResources(value, {
    weeks: 1,
    budget: 0,
    teamSize: 1,
    excluded: ["people", "venue", "device", "company"],
  })
  const text = [value.reason, value.action, value.question].join(" ").normalize("NFKC")
  if (
    /(?:你已|可见你|证明了|验证了|成功率|说明了?你|根据你的记录|据你(?:提供|上传)的|你的(?:试做|观察|实验|数据|结果|笔记)(?:说明|显示|证实|表明|可见)|可以得出|证据充分|导师同意|结论是|联系老师索取|现场采集|收集个人|联系受访者|招募|去问同学|[0-9]+%|网址|密钥|令牌|api[_ -]?key)/iu.test(
      text,
    )
  )
    throw new SyntaxError("不能把建议当作结论或要求私密资料")
  if (
    turn.outcome === "blocked" &&
    (!/(?:模拟|自拟|空表|假设|虚构|示例|空白|自编|纸上演练)/u.test(value.action) ||
      /(?:上传|提交原始|联系商家|私有资料|采集|收集|调取|索取|获取真实|抓取|导出后台|绕过|无须许可|无需许可|直接访问|访客记录|实测数据)/u.test(
        text,
      ))
  )
    throw new SyntaxError("缺材料或许可时仅可建议模拟演练")
  return value
}
