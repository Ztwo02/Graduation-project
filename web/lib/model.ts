import { z } from "zod"

export const fields = {
  design: "设计与创意",
  software: "计算机与软件",
  research: "经济与管理",
} as const
export const sectors = { culture: "文旅文博", retail: "零售电商", campus: "教育校园" } as const
export const resourceLabels = {
  people: "受访者",
  venue: "现场调研",
  device: "专用设备",
  company: "企业数据",
} as const
export const levels = ["", "入门", "进阶", "挑战"] as const
export const sourceLabels = { university: "高校公开", author: "作者自述" } as const
export const recordLabels = {
  showcase: "校方作品展",
  catalogue: "题名公示",
  abstract: "论文摘要",
  fulltext: "论文全文",
  repository: "作者项目仓库",
  report: "校方报道",
} as const
const field = z.enum(["design", "software", "research"])
const industry = z.enum(["culture", "retail", "campus"])
const resource = z.enum(["people", "venue", "device", "company"])
export type Field = keyof typeof fields
export type Sector = keyof typeof sectors
export type Resource = keyof typeof resourceLabels

const id = z.string().regex(/^[a-z0-9-]{2,60}$/)
const line = z.string().trim().min(1)
const url = z.url({ protocol: /^https$/ })
// A reading shortcut must point inside the original document or repository.
// Authors of catalogue entries cannot use it to supply an unrelated URL.
const readingEntry = z.union([
  z.strictObject({ page: z.int().min(1).max(2000), label: line.max(24) }),
  z.strictObject({
    location: line.regex(/^(?:tree|blob)\/[\w-]+\/[\p{L}\p{N}_-]+(?:\.[a-z0-9]+)?$/u),
    label: line.max(24),
  }),
])
const work = z.strictObject({
  id,
  title: line,
  original: line,
  field,
  industry,
  school: line.nullable(),
  author: line,
  year: z.int().min(1900).max(2100).nullable(),
  tags: z.array(line).min(1),
  teaser: line,
  description: line,
  evidence: line.min(9),
  url,
  feature: z.int().positive().nullable(),
  source: z.enum(["university", "author"]),
  record: z.enum(["showcase", "catalogue", "abstract", "fulltext", "repository", "report"]),
  // Older snapshots omit these optional fields. Never fabricate a source guide.
  guide: z
    .strictObject({ look: line, boundary: line, insight: line, entry: readingEntry.optional() })
    .optional(),
  checkedAt: z.iso.date(),
  status: z.enum(["published", "paused", "draft"]),
  rights: z.enum(["reference-only", "licensed"]),
})
const level = z.int().min(1).max(3)
export const skillLabels = {
  web: "前端开发",
  logic: "程序逻辑与测试",
  data: "数据处理",
  spatial: "三维与 AR",
  draw: "插画与图形",
  layout: "版式与信息设计",
  craft: "实物打样",
  prototype: "交互原型",
  table: "表格分析",
  reading: "资料分析",
  survey: "问卷与实验",
  interview: "访谈与观察",
} as const
export const skillSchema = z.enum(
  Object.keys(skillLabels) as [keyof typeof skillLabels, ...(keyof typeof skillLabels)[]],
)
export type Skill = z.infer<typeof skillSchema>
const focusSchema = z.strictObject({
  title: line.max(16),
  question: line.max(48),
  action: line.max(72),
  proof: line.max(38).optional(),
  followUp: z.strictObject({ task: line.max(62), proof: line.max(28) }).optional(),
})
const studioSchema = z
  .strictObject({
    skill: skillSchema,
    subject: line.max(55),
    examples: z.tuple([line.max(18), line.max(18)]),
    choices: z.tuple([focusSchema, focusSchema]),
  })
  .refine(
    (s) => s.examples[0] !== s.examples[1] && s.choices[0].title !== s.choices[1].title,
    "请提供两种不同的做法和对象",
  )
export type Studio = z.infer<typeof studioSchema>
const direction = z.strictObject({
  studio: studioSchema.optional(),
  id,
  workIds: z.array(id).min(1),
  title: line,
  level,
  weeks: z.tuple([z.int().positive(), z.int().positive()]).refine(([min, max]) => min <= max),
  cost: z.int().nonnegative(),
  teamSize: z.int().positive(),
  resources: z.array(resource),
  skills: z.array(line).min(1),
  question: line,
  scope: line,
  deliverable: line,
  method: line,
  measure: line,
  risk: line,
  fallback: line,
  firstWeek: line,
  extension: line,
  route: z
    .strictObject({
      fit: line,
      pivot: line,
      sample: z.tuple([line, line, line]),
      mentor: line.max(86),
    })
    .optional(),
})
const sector = z.strictObject({
  id: industry,
  title: line,
  cover: id,
  name: line,
  url,
  description: line,
  stages: z.array(line),
  questions: z.strictObject({ software: line, design: line, research: line }),
  sourceNote: line,
  spotlight: z
    .strictObject({
      question: line,
      directions: z.strictObject({ design: id, software: id, research: id }),
    })
    .optional(),
})
const catalogSchema = z.strictObject({
  works: z.array(work),
  directions: z.array(direction),
  industries: z.array(sector),
})
export type Catalog = z.infer<typeof catalogSchema>
export type Work = z.infer<typeof work>
export type Direction = z.infer<typeof direction>
export type Industry = z.infer<typeof sector>
export const constraintsSchema = z.strictObject({
  field: field.optional(),
  industry: industry.optional(),
  level: level.optional(),
  weeks: z.int().min(1).max(104).optional(),
  budget: z.int().min(0).max(1_000_000).optional(),
  teamSize: z.int().min(1).max(50).optional(),
  excluded: z.array(resource).max(4).optional(),
  interest: z.string().max(180).optional(),
  focus: id.optional(),
})
export type Constraints = z.infer<typeof constraintsSchema>

export function parseCatalog(raw: unknown): Catalog {
  const data = catalogSchema.parse(raw)
  for (const items of [data.works, data.directions, data.industries]) {
    if (new Set(items.map((i) => i.id)).size !== items.length) throw Error("目录内有重复 ID")
  }
  const workIds = new Set(data.works.map((w) => w.id))
  if (data.works.some((w) => (w.source === "author") !== (w.record === "repository")))
    throw Error("来源类型与材料不符")
  for (const work of data.works) {
    const entry = work.guide?.entry
    if (!entry) continue
    const url = new URL(work.url)
    const valid =
      "page" in entry
        ? work.record === "fulltext" && url.pathname.toLowerCase().endsWith(".pdf")
        : work.record === "repository" &&
          url.hostname === "github.com" &&
          /^\/[\w.-]+\/[\w.-]+$/.test(url.pathname)
    if (!valid) throw Error("阅读入口与原作不符 " + work.id)
  }
  const industries = new Set(data.industries.map((i) => i.id))
  for (const d of data.directions) {
    if (d.workIds.some((k) => !workIds.has(k))) throw Error("无效的原作引用 " + d.id)
  }
  if (
    data.industries.some((i) => !workIds.has(i.cover)) ||
    data.works.some((w) => !industries.has(w.industry))
  )
    throw Error("无效的行业引用")
  for (const group of data.industries) {
    if (!group.spotlight) continue
    for (const [field, id] of Object.entries(group.spotlight.directions)) {
      const direction = data.directions.find((d) => d.id === id)
      const work = data.works.find((w) => w.id === direction?.workIds[0])
      if (work?.field !== field || work.industry !== group.id)
        throw Error("行业专题引用了不匹配的方向 " + id)
    }
  }
  return data
}

// Fail closed: a withdrawn reference invalidates the associated recommendations too.
export function published(data: Catalog): Catalog {
  const works = data.works.filter((w) => w.status === "published")
  const ids = new Set(works.map((w) => w.id))
  const directions = data.directions.filter((d) => d.workIds.every((id) => ids.has(id)))
  const available = new Set(directions.map((d) => d.id))
  const industries = data.industries.map((group) => {
    if (
      !group.spotlight ||
      Object.values(group.spotlight.directions).every((id) => available.has(id))
    )
      return group
    const { spotlight: _, ...fallback } = group
    return fallback
  })
  return { works, directions, industries }
}
export const primary = (catalog: Catalog, direction: Direction) =>
  catalog.works.find((w) => w.id === direction.workIds[0])!
export const directionsFor = (catalog: Catalog, w: Work) =>
  catalog.directions.filter((d) => d.workIds[0] === w.id)
export const mainDirection = (catalog: Catalog, w: Work) =>
  catalog.directions.find((d) => d.workIds[0] === w.id)
export const period = (d: Direction) => d.weeks[0] + "–" + d.weeks[1] + " 周"
export const price = (d: Direction) => (d.cost === 0 ? "无需额外预算" : "约 " + d.cost + " 元起")
export const attribution = (w: Work) => w.school ?? w.author
export const facts = (w: Work) => [attribution(w), w.tags[0], w.year].filter(Boolean).join("  ·  ")
export const originalLabel = (w: Work) =>
  ({
    catalogue: "查看公示",
    report: "查看报道",
    abstract: "查看摘要",
    fulltext: "查看原作",
    showcase: "查看原作",
    repository: "查看原作",
  })[w.record]

export const pathHref = (direction: Direction, jump = true) =>
  "/works/" + direction.workIds[0] + "?direction=" + direction.id + (jump ? "#direction" : "")

export function sourceEntry(work: Work) {
  const entry = work.guide?.entry
  if (!entry) return
  const url = new URL(work.url)
  if ("page" in entry) {
    url.hash = "page=" + entry.page
    return { label: entry.label + " · 第 " + entry.page + " 页", href: url.href }
  }
  url.pathname += "/" + entry.location
  return { label: entry.label, href: url.href }
}
