import lessons from "../../content/implementations.json"
import { type Blueprint, type Entity, type Feature } from "./blueprint"
import {
  blankColumn,
  blankEndpoint,
  buildBasis,
  newJob,
  type Column,
  type Table,
  type Endpoint,
  type BuildEdit,
} from "./build-book"
import { findReference, type ComputingRoute } from "./computing"
import { dataUses, firstFeatures } from "./design-review"

type Definition = {
  entity: string
  name: string
  primary: string[]
  rows: (string | number | null)[][]
  optional?: string[]
  references?: Record<string, string>
}
type Operation = { feature: string; action: string; call?: string; error?: string }
type Lesson = { tables: Definition[]; check: string; operations: Operation[] }
const library = new Map<string, Lesson>(Object.entries(lessons))

// An optional reading never turns into the source of a student's own work.
// Only offer editorial rules for the matching active example.
export function lessonFor(b: Blueprint, route?: ComputingRoute) {
  if (!route || route.track !== b.track || !b.origin || !findReference([route], b.origin)) return
  return library.get(route.item.id)
}
function short(text: string) {
  return text.length <= 320 ? text : text.slice(0, 319).replace(/[\uD800-\uDBFF]$/, "") + "…"
}
function typeFor(name: string): Column["type"] {
  if (/^(cancelled|closed|estimated|selected)$/i.test(name)) return "BOOLEAN"
  if (/^(target|date|lastObserved)$/i.test(name)) return "DATE"
  if (/^(startAt|validFrom|validUntil|time)$/i.test(name)) return "DATETIME"
  if (/^(hiddenIds)$/i.test(name)) return "JSON"
  if (
    /^(x|y|width|height|distance|distanceCm|volumeMl|local[XYZ]|[xy]Metres|startSec|endSec|prediction)$/i.test(
      name,
    )
  )
    return "REAL"
  if (
    /(Min|Fen|Ms|Count)$|^(start|end|open|close|duration|quota|remaining|revision|previousRevision|assigned|capacity|quantity|count|version)$/i.test(
      name,
    )
  )
    return "INTEGER"
  return "TEXT"
}
export function fieldsFrom(s: string) {
  return s
    .split(/[,，、；;\n]/u)
    .map((x) => x.trim())
    .filter(Boolean)
}
function roleFor(name: string, def?: Definition): Column["role"] {
  if (def ? def.primary.includes(name) : /^id$/i.test(name)) return "primary"
  return def?.optional?.includes(name) ? "optional" : "required"
}
function makeTable(e: Entity, def?: Definition): Table {
  const names = fieldsFrom(e.fields)
  const columns = names.map((name): Column => ({
    ...blankColumn(name),
    type: typeFor(name),
    role: roleFor(name, def),
  }))
  return { entity: e.id, name: def?.name ?? e.name, rule: e.constraint, columns }
}
function makeCall(f: Feature, contract: string, error: string): Endpoint {
  const parts = contract.trim().match(/^([^（(\s]+)\s*[（(](.*?)[)）]\s*(?:→|->|=>)\s*(.+)$/su)
  return {
    ...blankEndpoint(f.id),
    path: parts?.[1] ?? "",
    request: parts?.[2] ?? contract,
    response: parts?.[3] ?? "",
    error,
  }
}
export function canStart(b: Blueprint) {
  return !!b.entities.length && !!firstFeatures(b).length
}

export function proposeBuild(
  b: Blueprint,
  route?: ComputingRoute,
): Extract<BuildEdit, { kind: "start" }> {
  const lesson = lessonFor(b, route)
  const defs = b.entities.map((e) => {
    const original = route?.pattern.data.find((d) => d.name === e.name && d.fields === e.fields)
    if (original) return lesson?.tables.find((t) => t.entity === original.name)
  })
  const tables = b.entities.map((e, i) => makeTable(e, defs[i]))
  defs.forEach((def, i) => {
    for (const [field, destination] of Object.entries(def?.references ?? {})) {
      const [name, key] = destination.split(".")
      const c = tables[i].columns.find((c) => c.name === field)
      const target = tables[defs.findIndex((d) => d?.name === name)]?.columns.find(
        (c) => c.name === key,
      )
      if (c && target) c.target = target.id
    }
  })
  const core = firstFeatures(b)
  const modules = Array.from(new Set(core.map((f) => f.module.trim())))
  const endpoints: Endpoint[] = []
  const units = core.map((f, i) => {
    const index =
      route?.pattern.features.findIndex(
        (x) => x.name === f.name && x.module === f.module && x.logic === f.logic,
      ) ?? -1
    const op = index >= 0 ? lesson?.operations.find((x) => x.feature === f.name) : undefined
    const originalCall = op ? index === 0 : i === 0
    const call = originalCall ? b.overview.contract : (op?.call ?? "")
    const error = originalCall ? b.overview.failure : (op?.error ?? "")
    endpoints.push(makeCall(f, call, error))
    const test = b.cases.find((t) => t.feature === f.id && t.input.trim() && t.expected.trim())
    const access = dataUses(b, f.id) || "先指定读写的数据"
    const action =
      op?.action ||
      (f.logic.trim() ? "在「" + (f.module.trim() || "模块") + "」实现这条规则。" + f.logic : "")
    const exercise = test
      ? "用「" + test.input + "」调用接口，逐项对照预期。"
      : "补一个正常输入和一个刚好越界的输入，在相同初始条件下分别调用。"
    const tasks = [
      newJob(
        short(action),
        short("一段可重跑的最小实现，附上操作前后记录。数据范围为" + access + "。"),
      ),
      newJob(short(exercise), "保存运行环境、输入、返回值和变化的字段，给每次运行一个可查的编号。"),
    ]
    return {
      feature: f.id,
      name: f.name,
      module: f.module,
      batch: modules.indexOf(f.module.trim()) + 1,
      epoch: 0,
      tasks,
    }
  })
  return { kind: "start", value: { basis: buildBasis(b), tables, endpoints, units } }
}

// Only an exact match to the public exercise may offer fixture data.
// The comparison ignores local identifiers, never edits a student's tables,
// and does not synthesize example values from student text.
export function matchingLesson(b: Blueprint, tables: Table[], route?: ComputingRoute) {
  const lesson = lessonFor(b, route)
  if (
    !lesson ||
    !route ||
    lesson.tables.length !== tables.length ||
    tables.length !== b.entities.length
  )
    return
  const references = new Map(
    tables.flatMap((t) => t.columns.map((c) => [c.id, t.name + "." + c.name] as const)),
  )
  for (const [i, def] of lesson.tables.entries()) {
    const orig = route.pattern.data[i],
      e = b.entities[i]
    if (
      !orig ||
      e.name !== orig.name ||
      e.fields !== orig.fields ||
      e.constraint !== orig.constraint
    )
      return
    const t = tables.find((t) => t.entity === e.id)
    const names = fieldsFrom(orig.fields)
    if (
      !t ||
      t.name !== def.name ||
      t.rule !== orig.constraint ||
      t.columns.length !== names.length
    )
      return
    for (const [j, c] of t.columns.entries()) {
      if (c.name !== names[j] || c.type !== typeFor(c.name) || c.role !== roleFor(c.name, def))
        return
      const target = c.target ? references.get(c.target) : ""
      if (target !== (def.references?.[c.name] ?? "")) return
    }
  }
  return lesson
}
