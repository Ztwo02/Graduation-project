import {
  fields,
  levels,
  resourceLabels,
  constraintsSchema,
  sectors,
  directionsFor,
  primary,
  published,
  type Work,
  type Constraints,
  type Catalog,
  type Direction,
} from "./model"
const normalize = (s: string) => s.normalize("NFKC").toLowerCase()
export interface SearchFilters extends Pick<Constraints, "industry" | "field" | "level"> {
  q?: string
  plan?: keyof typeof plans
  source?: Work["source"]
  record?: Work["record"]
  order?: "year" | "short" | "curated"
}
export const plans = { solo: "单人零预算", month: "四周零预算" } as const
export const soloConstraints = (short = false): Constraints => ({
  teamSize: 1,
  budget: 0,
  excluded: ["people", "venue", "device", "company"],
  ...(short ? { weeks: 4 } : {}),
})

export interface ExhibitHit {
  work: Work
  direction?: Direction
}

// A work is listed once. All constraints, including words from the topic,
// must be met by a single path. Carry that path through to the detail page.
export function explore(catalog: Catalog, filter: SearchFilters): ExhibitHit[] {
  const query = normalize(filter.q ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const active = published(catalog)
  const limits = filter.plan && soloConstraints(filter.plan === "month")
  const result: ExhibitHit[] = []
  for (const w of active.works) {
    if (
      (filter.industry && filter.industry !== w.industry) ||
      (filter.field && filter.field !== w.field) ||
      (filter.source && filter.source !== w.source) ||
      (filter.record && filter.record !== w.record)
    )
      continue
    const workText = normalize(
      [
        w.title,
        w.original,
        w.school,
        w.author,
        w.year,
        ...w.tags,
        w.teaser,
        w.description,
        fields[w.field],
        sectors[w.industry],
      ].join(" "),
    )
    const missing = query.filter((token) => !workText.includes(token))
    const options = directionsFor(active, w)
    const hits = options.filter((d) => {
      if (filter.level && d.level !== filter.level) return false
      if (limits && conflicts(active, d, limits).length) return false
      if (!missing.length) return true
      const text = normalize([d.title, d.question, d.scope, d.deliverable, ...d.skills].join(" "))
      return missing.every((token) => text.includes(token))
    })
    if (!hits.length && (options.length || missing.length || limits || filter.level)) continue
    if (filter.order === "short") hits.sort((a, b) => a.weeks[0] - b.weeks[0])
    result.push({ work: w, direction: hits[0] })
  }
  if (filter.order === "year") result.sort((a, b) => (b.work.year ?? 0) - (a.work.year ?? 0))
  if (filter.order === "short")
    result.sort((a, b) => (a.direction?.weeks[0] ?? Infinity) - (b.direction?.weeks[0] ?? Infinity))
  return result
}
export function filterWorks(catalog: Catalog, filter: SearchFilters): Work[] {
  return explore(catalog, filter).map((hit) => hit.work)
}

export function conflicts(catalog: Catalog, d: Direction, c: Constraints): string[] {
  const w = primary(catalog, d)
  const missing: string[] = []
  if (c.field && w.field !== c.field) missing.push("属于" + fields[w.field])
  if (c.industry && w.industry !== c.industry) missing.push("属于" + sectors[w.industry])
  if (c.weeks !== undefined && d.weeks[0] > c.weeks)
    missing.push("至少需 " + d.weeks[0] + " 周，还差 " + (d.weeks[0] - c.weeks) + " 周")
  if (c.budget !== undefined && d.cost > c.budget)
    missing.push("预计 " + d.cost + " 元起，还差 " + (d.cost - c.budget) + " 元")
  if (c.level !== undefined && d.level > c.level) missing.push("难度为" + levels[d.level])
  if (c.teamSize !== undefined && d.teamSize > c.teamSize)
    missing.push("至少需 " + d.teamSize + " 人，还差 " + (d.teamSize - c.teamSize) + " 人")
  const blocked = d.resources.filter((r) => c.excluded?.includes(r))
  if (blocked.length) missing.push("需要" + blocked.map((r) => resourceLabels[r]).join("、"))
  return missing
}

// A broad major or sector should not outweigh a topic the student actually named.
const broadTerms = new Set([
  "设计",
  "视觉传达",
  "论文",
  "电商",
  "旅游",
  "软件开发",
  "经管",
  "计算机",
  "旅游管理",
  "校园",
])
function preference(catalog: Catalog, d: Direction, c: Constraints): number {
  const w = primary(catalog, d)
  const keywords = [
    ...w.tags,
    ...d.skills,
    w.title,
    w.author,
    "地图",
    "设计",
    "论文",
    "检索",
    "包装",
    "文物",
    "原型",
    "问卷",
    "电商",
    "3D",
    "摄影",
    "食堂",
    "库存",
    "评论",
    "博物馆",
    "网页",
    "交互",
    "报名",
    "展览",
    "旅游",
    "满减",
    "菜单",
    "客流",
    "自习室",
    "预约",
    "工序",
    "月历",
    "招生",
    "退货",
    "运费",
    "城市漫游",
    "活动",
    "折页",
    "杯套",
    "旋钮",
    "接缝",
    "优惠券",
    "并发",
    "名额",
    "选题系统",
    "访谈",
    "退回",
    "服饰",
    "代选",
    "渠道",
    "预制菜",
    "纹样",
    "跟踪",
    "屏幕",
    "缩略图",
    "共用库存",
    "日历",
    "地标",
    "贴纸",
    "导览",
    "时间轴",
    "行程",
    "科研",
  ]
  const text = normalize(
    [w.title, w.author, w.teaser, ...w.tags, d.title, d.question, d.method, ...d.skills].join(" "),
  )
  const interest = normalize(c.interest ?? "")
  const overlap = [...new Set(keywords.map(normalize))]
    .filter((k) => text.includes(k) && interest.includes(k))
    .reduce((total, term) => total + (broadTerms.has(term) ? 1 : 10), 0)
  return (w.id === c.focus ? 1000 : 0) + overlap + (c.weeks && d.weeks[1] <= c.weeks ? 2 : 0)
}

export function candidateDirections(catalog: Catalog, c: Constraints): Direction[] {
  const active = published(catalog)
  const ranked = active.directions
    .filter((d) => conflicts(active, d, c).length === 0)
    .map((d) => ({ d, score: preference(active, d, c) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.d)
  // An explicit work may have two useful variants. For broad discovery,
  // surface different works first without discarding alternative directions.
  const seen = new Set<string>()
  const first: Direction[] = [],
    rest: Direction[] = []
  for (const d of ranked) {
    const id = d.workIds[0]
    if (id !== c.focus && seen.has(id)) rest.push(d)
    else first.push(d)
    seen.add(id)
  }
  return first.concat(rest)
}
export function matchDirections(catalog: Catalog, c: Constraints): Direction[] {
  return candidateDirections(catalog, c).slice(0, 3)
}

export function matchExplanation(d: Direction, c: Constraints) {
  const details = []
  if (c.weeks)
    details.push(c.weeks + (c.weeks < d.weeks[1] ? " 周适合做最小范围" : " 周能覆盖预计周期"))
  if (c.budget !== undefined) details.push(d.cost ? "起步费用在预算内" : "无需额外支出")
  if (!d.resources.length)
    details.push(d.teamSize === 1 ? "可用现有工具独立完成" : "无需额外招募或联系企业")
  if (!details.length) details.push("可以从" + d.skills.slice(0, 2).join("、") + "入手")
  return details.join("，") + "。"
}

export interface GapReport {
  message: string
  revision?: { key: "weeks" | "budget"; value: number; count: number }
}

// The preview can change one number at a time. Never infer new access to people,
// sites, hardware or data. A confirmed request still passes through rank().
export function gapReport(catalog: Catalog, c: Constraints): GapReport {
  const active = published(catalog)
  const relevant = active.directions.filter((d) => {
    const w = primary(active, d)
    return (!c.field || w.field === c.field) && (!c.industry || w.industry === c.industry)
  })
  if (!relevant.length)
    return { message: "这个专业与行业的组合还没有可用的公开案例。可以换个行业，或先浏览作品展。" }
  const checks = relevant.map((d) => ({ d, missing: conflicts(active, d, c) }))
  if (checks.some((row) => !row.missing.length)) return { message: "已有方向符合当前条件。" }
  for (const key of ["weeks", "budget"] as const) {
    const current = c[key]
    if (current === undefined) continue
    const possible = relevant.filter(
      (d) => !conflicts(active, d, { ...c, [key]: undefined }).length,
    )
    if (!possible.length) continue
    const value = Math.min(...possible.map((d) => (key === "weeks" ? d.weeks[0] : d.cost)))
    const next = { ...c, [key]: value }
    if (!constraintsSchema.safeParse(next).success) continue
    const count = possible.filter((d) => !conflicts(active, d, next).length).length
    if (count) {
      const unit = key === "weeks" ? " 周" : " 元"
      const threshold = key === "weeks" ? "最短预计周期" : "最低预计开销"
      return {
        message:
          "保留其他条件，" +
          threshold +
          "是 " +
          value +
          unit +
          "，还差 " +
          (value - current) +
          unit +
          "。只改这一项，可匹配 " +
          count +
          " 个方向。",
        revision: { key, value, count },
      }
    }
  }
  const examples = checks
    .sort((a, b) => a.missing.length - b.missing.length)
    .slice(0, 2)
    .map(({ d, missing }) => "《" + d.title + "》" + missing.join("，") + "。")
  return { message: examples.join("") + "请核对实际可用的条件。" }
}
