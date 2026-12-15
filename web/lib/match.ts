import {
  fields,
  sectors,
  mainDirection,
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
  order?: "year" | "short" | "curated"
}
export const plans = { solo: "单人零预算", month: "四周零预算" } as const
export const soloConstraints = (short = false): Constraints => ({
  teamSize: 1,
  budget: 0,
  excluded: ["people", "venue", "device", "company"],
  ...(short ? { weeks: 4 } : {}),
})

export function filterWorks(catalog: Catalog, filter: SearchFilters): Work[] {
  const query = normalize(filter.q ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const active = published(catalog)
  const limits = filter.plan && soloConstraints(filter.plan === "month")
  const result = active.works.filter((w) => {
    if (
      (filter.industry && filter.industry !== w.industry) ||
      (filter.field && filter.field !== w.field) ||
      (filter.source && filter.source !== w.source)
    )
      return false
    const d = mainDirection(active, w)
    if (filter.level && filter.level !== d?.level) return false
    if (limits && (!d || conflicts(active, d, limits).length)) return false
    const text = normalize(
      [
        w.title,
        w.original,
        w.school,
        w.author,
        w.year,
        w.tags.join(" "),
        w.teaser,
        w.description,
        fields[w.field],
        sectors[w.industry],
        d?.title,
        d?.skills.join(" "),
      ].join(" "),
    )
    return query.every((token) => text.includes(token))
  })
  if (filter.order === "year") result.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
  if (filter.order === "short")
    result.sort(
      (a, b) =>
        (mainDirection(active, a)?.weeks[0] ?? Infinity) -
        (mainDirection(active, b)?.weeks[0] ?? Infinity),
    )
  return result
}

export function conflicts(catalog: Catalog, d: Direction, c: Constraints): string[] {
  const w = primary(catalog, d)
  const missing: string[] = []
  if (c.field && w.field !== c.field) missing.push("专业")
  if (c.industry && w.industry !== c.industry) missing.push("行业")
  if (c.weeks !== undefined && d.weeks[0] > c.weeks) missing.push("周期")
  if (c.budget !== undefined && d.cost > c.budget) missing.push("预算")
  if (c.level !== undefined && d.level > c.level) missing.push("难度")
  if (c.teamSize !== undefined && d.teamSize > c.teamSize) missing.push("人数")
  if (d.resources.some((r) => c.excluded?.includes(r))) missing.push("资源")
  return missing
}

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
    "活动",
  ]
  const text = normalize([w.title, w.teaser, ...w.tags, d.title, d.method, ...d.skills].join(" "))
  const interest = normalize(c.interest ?? "")
  const overlap = [...new Set(keywords.map(normalize))].filter(
    (k) => text.includes(k) && interest.includes(k),
  ).length
  return (w.id === c.focus ? 1000 : 0) + overlap * 10 + (c.weeks && d.weeks[1] <= c.weeks ? 2 : 0)
}

export function candidateDirections(catalog: Catalog, c: Constraints): Direction[] {
  const active = published(catalog)
  return active.directions
    .filter((d) => conflicts(active, d, c).length === 0)
    .map((d) => ({ d, score: preference(active, d, c) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.d)
}
export function matchDirections(catalog: Catalog, c: Constraints): Direction[] {
  return candidateDirections(catalog, c).slice(0, 3)
}

export function matchExplanation(d: Direction, c: Constraints) {
  const details = []
  if (c.weeks) details.push(c.weeks < d.weeks[1] ? "时间只够做最小范围" : "周期可以覆盖预计范围")
  if (c.budget !== undefined) details.push(d.cost ? "预计起步费用在预算内" : "可用已有工具完成")
  if (!d.resources.length) details.push("无需额外招募或联系企业")
  if (!details.length) details.push("可以从" + d.skills.slice(0, 2).join("、") + "入手")
  return details.join("，") + "。"
}

export function shortfall(catalog: Catalog, c: Constraints): string {
  const relevant = published(catalog).directions.filter((d) => {
    const w = primary(catalog, d)
    return (!c.field || w.field === c.field) && (!c.industry || w.industry === c.industry)
  })
  if (!relevant.length)
    return "这个专业与行业的组合还没有公开案例。可尝试其他行业，或先浏览作品展。"
  const min = Math.min(...relevant.map((d) => d.weeks[0]))
  if (c.weeks !== undefined && c.weeks < min)
    return "这一范围的最短预计周期是 " + min + " 周。可以调整周期，或换一个行业。"
  const gaps = [...new Set(relevant.flatMap((d) => conflicts(catalog, d, c)))]
  return (
    "现有方向受到" + gaps.join("、") + "限制。请根据实际情况调整条件，或先收藏感兴趣的参考作品。"
  )
}
