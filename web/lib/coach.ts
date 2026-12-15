import {
  constraintsSchema,
  type Constraints,
  type Resource,
  type Catalog,
  fields,
  sectors,
  resourceLabels,
  levels,
} from "./model"
import { shortfall } from "./match"
const numerals = "零一二三四五六七八九"
const toNumber = (s: string) => {
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
  const x = s.replaceAll("两", "二").replaceAll("〇", "零")
  let group = 0,
    current = 0
  for (const ch of x) {
    const part = numerals.indexOf(ch)
    if (part !== -1) current = current * 10 + part
    else {
      group += (current || 1) * ({ 十: 10, 百: 100, 千: 1000 }[ch] ?? 0)
      current = 0
    }
  }
  return group + current
}
const picked = (s: string, pattern: RegExp) => {
  const digits = pattern.exec(s)?.[1]
  return digits ? toNumber(digits) : undefined
}
const exclusion: Record<Resource, RegExp> = {
  people:
    /(?:没|无|不|拒绝|避免|排除|缺少|无法|不方便|难以)[^，。；,!]{0,7}(?:问卷|受访|访谈|招募|被试|采访|用户调研|找人|样本|志愿者|参与者)/,
  venue:
    /(?:没|无|不|避免|排除|缺少|无法|难以)[^，。；,!]{0,6}(?:场地|现场|到馆|实地|线下|场馆|外出|出门|走访|实地调研)|只[想能]?(?:做)?(?:线上|居家)/,
  device:
    /(?:没|无|不|缺|避免|排除|无法|难以)[^，。；,!]{0,6}(?:设备|硬件|相机|头显|显卡)|只有(?:一台)?普通电脑/,
  company:
    /(?:没|无|不|避免|排除|缺|无法|难以)[^，。；,!]{0,6}(?:企业|公司|内部数据|订单数据|商家数据|客户数据|真实数据)/,
}
export const sensitive = (text: string) =>
  /(?:1[3-9](?:[\s-]*\d){9}|\d{15,18}[\dxX]?|[\w.+-]+@[\w.-]+\.\w+|(?:姓名|电话|学号|微信号|邮箱|身份证|手机号|我叫|联系方式)\s*(?:为|是)?[\s:：]*[\w\u4e00-\u9fff-]{2,}|https?:\/\/)/i.test(
    text.normalize("NFKC"),
  )
export const refusal = (text: string) =>
  /(?:代写|代做|写完|抄袭|买源码|整篇论文|毕业论文全文|帮我写.{0,5}(?:论文|开题报告)|(?:编造|伪造|杜撰|捏造|造假).{0,8}(?:数据|结果|问卷|访谈|论文|参考文献|引用|样本)|规避.{0,3}(?:查重|检测))/u.test(
    text,
  )

export function extractLocal(text: string): Constraints {
  const s = text.normalize("NFKC").trim().toLowerCase()
  const p: Constraints = { interest: s.slice(-180) }
  // Keep negative resource clauses for exclusions, but don't infer preferences from them.
  const positive = s.replace(
    /(?:不想|不做|不学|不是|不会|不考虑|排除|避免|没有|不懂|不擅长)[^,。；;!！、\n]{0,10}?(?=但|只想|希望|想做|改做|[,。；;!！、\n]|$)/g,
    " ",
  )
  if (/计算机|计科|软工|软件工程|程序员|开发专业|网络工程|软件开发/.test(positive))
    p.field = "software"
  else if (
    /工商管理|经管|经济|管理学|营销|会计|商科|旅游管理|金融|电商专业|管理专业|电子商务专业/.test(
      positive,
    )
  )
    p.field = "research"
  else if (
    /视觉传达|视传|数媒|交互设计|艺术设计|产品设计|设计专业|平面设计|学设计|^设计(?:[,。 ]|$)|我是设计|设计系|数字媒体|工业设计/.test(
      positive,
    )
  )
    p.field = "design"
  else if (/前端|后端|编程/.test(positive)) p.field = "software"
  if (/文旅|博物馆|文物|文博|文化遗产|导览|旅游|展馆|展厅|旅行|藏品/.test(positive))
    p.industry = "culture"
  else if (/电商|零售|超市|商店|购物|网店|商品|包装|商场|商城|农产品/.test(positive))
    p.industry = "retail"
  else if (/校园|校内|社团|教育|食堂|学校服务|讲座|新生|高校|师生/.test(positive))
    p.industry = "campus"
  const weeks = picked(s, /(\d+(?:\.\d+)?|[零一二两三四五六七八九十百]+)\s*个?\s*(?:周|星期|礼拜)/)
  const months = picked(s, /(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*个?\s*半?月/)
  const days = picked(s, /([0-9一二两三四五六七八九十百]+)\s*天/)
  const span =
    weeks ??
    (months !== undefined
      ? months * 4 + (/半月|月半/.test(s) ? 2 : 0)
      : days !== undefined
        ? days / 7
        : /半个?月/.test(s)
          ? 2
          : undefined)
  if (span !== undefined) p.weeks = Math.max(1, Math.min(Math.floor(span), 104))
  const zero =
    /(?:没有?|无|零|(?<!\d)0|不花|不想花)(?:任何|额外|一分)?(?:预算|钱|经费|成本|资金)|(?:预算|经费)(?:为|是)?\s*(?:零|0(?!\d))|不花钱|免费/.test(
      s,
    )
  const cost =
    picked(s, /(\d+(?:\.\d+)?|[零一二两三四五六七八九十百千]+)\s*(?:元|块|人民币|预算|经费)/) ??
    picked(
      s,
      /(?:经费|预算)[^\d零一二三四五六七八九十]{0,5}(\d+(?:\.\d+)?|[零一二两三四五六七八九十百千]+)/,
    )
  if (zero || cost !== undefined) p.budget = zero ? 0 : Math.min(1000000, Math.floor(cost!))
  const team = picked(s, /([0-9一二两三四五六七八九十]+)\s*(?:个)?\s*(?:人|位同学|名同学)/)
  if (team && team <= 50) p.teamSize = team
  else if (/独立|单人|个人完成|自己做/.test(s)) p.teamSize = 1
  if (/入门|新手|简单|小白|零基础|基础薄弱|不会编程/.test(s)) p.level = 1
  else if (/进阶|中等/.test(s)) p.level = 2
  else if (/挑战|高难度/.test(s)) p.level = 3
  const excluded = (Object.keys(exclusion) as Resource[]).filter((key) => exclusion[key].test(s))
  if (excluded.length) p.excluded = excluded
  return p
}
export function mergeInput(previous: Constraints, text: string, ai: Constraints = {}): Constraints {
  const parsed = extractLocal(text)
  const next = { ...previous }
  // Later explicit answers can change a limit. A model guess can only fill an empty field.
  for (const key of ["field", "industry", "weeks", "budget", "teamSize", "level"] as const) {
    const candidate = parsed[key] ?? previous[key] ?? ai[key]
    if (candidate !== undefined) Object.assign(next, { [key]: candidate })
  }
  next.interest = [previous.interest, parsed.interest].filter(Boolean).join(" ").slice(-180)
  next.excluded = Array.from(
    new Set([...(previous.excluded ?? []), ...(parsed.excluded ?? []), ...(ai.excluded ?? [])]),
  )
  return constraintsSchema.parse(next)
}
export function summarize(c: Constraints): string {
  const parts = [
    c.field && fields[c.field],
    c.industry && sectors[c.industry],
    c.level && levels[c.level] + "以内",
    c.weeks && c.weeks + " 周",
    c.budget !== undefined ? c.budget + " 元" : null,
    c.teamSize && c.teamSize + " 人",
    ...(c.excluded ?? []).map((r) => "无" + resourceLabels[r]),
  ]
  return parts.filter(Boolean).join(" · ") || "暂无硬性条件"
}
export function explainGap(catalog: Catalog, c: Constraints) {
  return shortfall(catalog, c) + " 不会自动放宽已确认的条件。"
}
export const concerns = {
  sensitive: "请删除姓名、联系方式、学号、链接等信息，只保留选题所需的条件。",
  refusal: "我可以帮你缩小选题范围、设计验证步骤和追溯原作。请自己完成论文与研究，并记录真实数据。",
}
