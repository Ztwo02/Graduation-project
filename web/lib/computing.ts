import entries from "../../content/computing.json"
import {
  blueprintSchema,
  newExample,
  newFeature,
  newTask,
  trackNames,
  type Blueprint,
  type AccessMode,
  type Reference,
  type Track,
} from "./blueprint"
import { levels, resourceLabels, sectors, type Catalog, type Direction, type Work } from "./model"

type IO = { input: string; expected: string }
type Part = { name: string; module: string; logic: string }
type Pattern = {
  title: string
  work: string
  original: string
  track: string
  audience: string
  stack: string
  reason: string
  contract: string
  invalid: IO
  edge: IO
  features: (Part & IO)[]
  later: Part
  data: { name: string; fields: string; constraint: string; access: string[] }[]
}
const library = new Map<string, Pattern>(Object.entries(entries))
export type ComputingRoute = { item: Direction; work: Work; pattern: Pattern; track: Track }
export const isTrack = (t: string): t is Track => Object.hasOwn(trackNames, t)

// Patterns are independent teaching examples. Join from the active catalogue
// only, never from the bundled works when a live edition withdraws a source.
export function computingRoutes(catalog: Catalog): ComputingRoute[] {
  const items = new Map(catalog.directions.map((d) => [d.id, d]))
  const works = new Map(catalog.works.filter((w) => w.status === "published").map((w) => [w.id, w]))
  const routes: ComputingRoute[] = []
  for (const [id, pattern] of library) {
    const item = items.get(id)
    const work = works.get(pattern.work)
    if (
      !item ||
      !work ||
      work.field !== "software" ||
      item.title !== pattern.title ||
      item.workIds[0] !== work.id ||
      !item.workIds.every((w) => works.has(w)) ||
      work.original !== pattern.original ||
      !isTrack(pattern.track)
    )
      continue
    routes.push({ item, work, pattern, track: pattern.track })
  }
  return routes
}
export function referenceFor({ item, work }: ComputingRoute): Reference {
  return {
    direction: item.id,
    title: item.title,
    work: work.id,
    original: work.original,
    url: work.url,
  }
}
export function findReference(routes: ComputingRoute[], ref?: Reference) {
  if (!ref) return
  return routes.find(
    ({ item, work }) =>
      item.id === ref.direction &&
      item.title === ref.title &&
      work.id === ref.work &&
      work.original === ref.original &&
      work.url === ref.url,
  )
}
export type ComputingFilters = {
  q: string
  track: string
  industry: string
  weeks: number
  level: number
  basic: boolean
}
export const initialFilters: ComputingFilters = {
  q: "",
  track: "",
  industry: "",
  weeks: 0,
  level: 0,
  basic: false,
}
const clean = (s: string) => s.normalize("NFKC").trim().toLowerCase()
// Match language names as tokens. "Java" should not return JavaScript
// assignments. Keep substring matching for Chinese concepts and domains.
function matches(words: string, term: string) {
  switch (term) {
    case "js":
    case "javascript":
      return /\bjavascript\b/.test(words)
    case "ts":
    case "typescript":
      return /\btypescript\b/.test(words)
    case "java":
      return /\bjava\b/.test(words)
    case "springboot":
      return /\bspring\s*boot\b/.test(words)
    case "ar":
      return /\bar\b/.test(words)
    case "ai":
      return /\bai\b/.test(words)
    default:
      return words.includes(term)
  }
}
export function filterComputing(routes: ComputingRoute[], filters: ComputingFilters) {
  const { q, track, industry, weeks, level, basic } = filters
  const terms = clean(q).split(/\s+/).filter(Boolean)
  return routes.filter(({ item: d, work, pattern, track: t }) => {
    if (
      (track && t !== track) ||
      (industry && work.industry !== industry) ||
      (weeks && d.weeks[0] > weeks) ||
      (level && d.level > level) ||
      (basic && (d.resources.length || d.cost > 0 || d.teamSize > 1))
    )
      return false
    const words = clean(
      [
        d.title,
        work.title,
        work.original,
        d.question,
        ...d.skills,
        trackNames[t],
        sectors[work.industry],
        levels[d.level],
        pattern.stack,
        pattern.reason,
        pattern.audience,
        pattern.contract,
        ...pattern.features.flatMap((f) => [f.name, f.module, f.logic]),
      ].join(" "),
    )
    return terms.every((term) => matches(words, term))
  })
}

export function resources(item: Direction) {
  return item.resources.map((r) => resourceLabels[r]).join("、") || "普通电脑"
}
export function patternBlueprint(route: ComputingRoute): Blueprint {
  const { item: d, pattern: p, track } = route
  const features = p.features.map(({ name, module, logic }) => ({
    ...newFeature(),
    name,
    module,
    logic,
  }))
  const entities = p.data.map(({ name, fields, constraint }) => ({
    id: crypto.randomUUID(),
    name,
    fields,
    constraint,
  }))
  const access = p.data.flatMap((record, index) =>
    record.access.flatMap((mode, i) =>
      mode === "none"
        ? []
        : [{ feature: features[i].id, entity: entities[index].id, mode: mode as AccessMode }],
    ),
  )
  const [first] = features
  const cases = p.features.map(({ input, expected }, i) => ({
    ...newExample(features[i].id),
    input,
    expected,
  }))
  cases.push(
    { ...newExample(first.id, "edge"), ...p.edge },
    { ...newExample(first.id, "invalid"), ...p.invalid },
  )
  return blueprintSchema.parse({
    key: crypto.randomUUID(),
    origin: referenceFor(route),
    track,
    overview: {
      title: d.title,
      audience: p.audience,
      goal: d.question,
      difference: "",
      stack: p.stack,
      reason: p.reason,
      contract: p.contract,
      failure: p.invalid.input + " → " + p.invalid.expected,
      ask: d.route?.mentor ?? "",
      aiUse: "",
    },
    features: [
      ...features,
      {
        ...newFeature(),
        name: p.later.name,
        module: p.later.module,
        deferral: p.later.logic,
        priority: "later",
      },
    ],
    entities,
    access,
    cases,
    week: [
      newTask(d.firstWeek, "一份列出输入与手算预期的样例表，标明数据来源。"),
      newTask(
        "只实现「" +
          first.name +
          "」。给「" +
          first.module +
          "」输入这组样例「" +
          cases[0].input +
          "」。",
        "保留可复现的最小演示，记录实际输出。预期是「" + cases[0].expected + "」。",
      ),
      newTask(
        "再试「" + p.edge.input + "」和「" + p.invalid.input + "」。记录与预期不一致的位置。",
        "一张含常规、边界、异常的对照表，以及下一次只改哪一项。",
      ),
    ],
  })
}
