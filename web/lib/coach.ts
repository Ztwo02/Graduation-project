import {
  constraintsSchema,
  type Constraints,
  type Resource,
  fields,
  sectors,
  resourceLabels,
  levels,
} from "./model"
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

// Calendar months are not elapsed time. For multiple estimates use the lower
// limit, excluding explicitly superseded or negated amounts. Ask for confirmation.
const numberToken = String.raw`(?:\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千]+)`
const range = `(${numberToken})(?:[到至~～—-](${numberToken}))?`
const duration = new RegExp(`(?:${range}(个半|半|个)?|(半个?))(周|星期|礼拜|月|天)`, "g")
const money = new RegExp(
  `((?:预算|经费|资金)(?:最多|上限|不超过|大约|大概|只有|只有约|为|是|约|[:=])?|[¥￥])?${range}(元|块|人民币|预算|经费)?`,
  "g",
)
function lower(a: string, b?: string) {
  return Math.min(toNumber(a), toNumber(b ?? a))
}
function obsolete(s: string, start: number) {
  const before = s.slice(0, start)
  return (
    /(?:并非|不是|没有|没到|不到|用不了|没法拿出|不足)(?:有|只有|还剩|预算|经费|为|是|整)?$/.test(
      before,
    ) || /(?:原来|原本|之前|过去|最初)[^,。;!]{0,8}$/.test(before)
  )
}
function teamCount(text: string) {
  const s = text.replace(/\s+/g, "")
  // A count of respondents is not an offer of help. Inspect the context
  // on both sides, then keep looking for an actual team in the same input.
  const counts = /([0-9一二两三四五六七八九十]+)个?(?:人(?!民币)|[位名](?:同学|队员|伙伴))/g
  for (const m of s.matchAll(counts)) {
    const n = toNumber(m[1])
    if (n < 1 || n > 50 || obsolete(s, m.index)) continue
    const before =
      s
        .slice(0, m.index)
        .split(/[,;。!?\n]/)
        .at(-1) ?? ""
    const after = s.slice(m.index + m[0].length).split(/[,;。!?\n]/)[0]
    if (/^(?:一组|组队|团队|小组|合作|分工|共同完成|一起做|做毕设)/.test(after)) {
      return /我和$/.test(before) && /[位名]/.test(m[0]) ? Math.min(50, n + 1) : n
    }
    if (
      /(?:问卷|调研|调查|受访|采访|访谈|招募|样本|被试|志愿者|测试|试用|邀请|参与者|找|访问|实验)/.test(
        before,
      ) ||
      /^(?:的)?(?:可|能|愿意|接受|参加|参与|受访|访谈|试用|样本|做问卷|反馈|数据|回答|测试|填写|被试|买|预约|座位)/.test(
        after,
      )
    )
      continue
    if (
      !before ||
      /(?:小组|团队|我们|组员|组内|组队)(?:共有|一共|总共|有|共|人数为?)?$/.test(before) ||
      /(?:只剩|还剩|有|是|只有|现在|改成|我|同学|室友)$/.test(before) ||
      /^(?:做|完成|负责|一起|独立|共同)/.test(after)
    )
      return n
  }
  return /独立|单人|个人完成|自己做/.test(s) ? 1 : undefined
}
function limits(text: string): Pick<Constraints, "weeks" | "budget"> {
  const s = text.replace(/\s+/g, "")
  const spans: number[] = [],
    amounts: number[] = []
  for (const m of s.matchAll(duration)) {
    const [, a, b, suffix, half, unit] = m
    if (obsolete(s, m.index)) continue
    if (unit === "月" && !half && !suffix?.includes("个")) continue
    const value = half ? 0.5 : lower(a, b) + (suffix?.includes("半") ? 0.5 : 0)
    spans.push(unit === "月" ? value * 4 : unit === "天" ? value / 7 : value)
  }
  for (const m of s.matchAll(money)) {
    const [, prefix, a, b, suffix] = m
    if ((!prefix && !suffix) || obsolete(s, m.index)) continue
    // Without an explicit currency unit, do not read a date or a team size as a fee.
    if (
      !suffix &&
      /^(?:个|年|月|日|号|人|名|位|周|星期|礼拜|天|%)/.test(s.slice(m.index + m[0].length))
    )
      continue
    amounts.push(lower(a, b))
  }
  if (/(?:没有?|无|零|不花|不想花)(?:任何|额外|一分)?(?:预算|钱|经费|成本|资金)|免费/.test(s))
    amounts.push(0)
  const result: Pick<Constraints, "weeks" | "budget"> = {}
  if (spans.length) result.weeks = Math.max(1, Math.min(104, Math.floor(Math.min(...spans))))
  if (amounts.length) result.budget = Math.min(1000000, Math.floor(Math.min(...amounts)))
  return result
}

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
  if (
    /文旅|博物馆|文物|文博|文化遗产|导览|旅游|展馆|展厅|旅行|藏品|景区|文创展|夏布|织造|手艺|传统工艺|城市漫游|city\s*walk/.test(
      positive,
    )
  )
    p.industry = "culture"
  else if (
    /电商|零售|超市|商店|购物|网店|商品|包装|商场|商城|农产品|咖啡|购物车|满减|退货|运费/.test(
      positive,
    )
  )
    p.industry = "retail"
  else if (
    /校园|校内|社团|教育|食堂|学校服务|讲座|新生|高校|师生|招生|自习室|自习座位/.test(positive)
  )
    p.industry = "campus"
  Object.assign(p, limits(s))
  const team = teamCount(s)
  if (team) p.teamSize = team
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
  // Numerical limits require explicit evidence in the text or manual confirmation.
  // A model cannot reinterpret a calendar date or a negated amount as a hard limit.
  for (const key of ["field", "industry", "weeks", "budget", "teamSize", "level"] as const) {
    const guess = key === "weeks" || key === "budget" || key === "teamSize" ? undefined : ai[key]
    const candidate = parsed[key] ?? previous[key] ?? guess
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
    ...(new Set(c.excluded).size === Object.keys(resourceLabels).length
      ? ["无外部资源"]
      : (c.excluded ?? []).map((r) => "无" + resourceLabels[r])),
  ]
  return parts.filter(Boolean).join(" · ") || "暂无硬性条件"
}
export const concerns = {
  sensitive: "请删除姓名、联系方式、学号、链接等信息，只保留选题所需的条件。",
  refusal: "我可以帮你缩小选题范围、设计验证步骤和追溯原作。请自己完成论文与研究，并记录真实数据。",
}
