import { z } from "zod"

export const trackNames = {
  web: "Web 与交互",
  backend: "后端与数据库",
  algorithm: "算法与优化",
  search: "搜索与推荐",
  data: "数据分析与预测",
  graphics: "图形与 AR",
  ai: "AI 应用与评测",
  device: "嵌入式与物联网",
  other: "其他方向",
} as const
export type Track = keyof typeof trackNames
const track = z.enum(Object.keys(trackNames) as [Track, ...Track[]])
export const priorities = { first: "首版", later: "以后再做", out: "这次不做" } as const
export const caseKinds = { normal: "常规", edge: "边界", invalid: "异常" } as const
const text = z.string().max(320)
const uuid = z.string().uuid()
const slug = z.string().regex(/^[a-z0-9-]{2,60}$/)
const reference = z.strictObject({
  direction: slug,
  title: z.string().min(1),
  work: slug,
  original: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
})
export type Reference = z.infer<typeof reference>

const overview = z.strictObject({
  title: z.string().max(90),
  audience: text,
  goal: text,
  difference: text,
  stack: text,
  reason: text,
  contract: text,
  failure: text,
  ask: text,
  aiUse: text,
})
export type Overview = z.infer<typeof overview>
const feature = z.strictObject({
  name: text,
  priority: z.enum(["first", "later", "out"]),
  module: text,
  logic: text,
  deferral: text,
})
export const accessNames = { read: "读取", write: "写入", both: "读写" } as const
const accessMode = z.enum(["read", "write", "both"])
export type AccessMode = z.infer<typeof accessMode>
const accessPair = { feature: uuid, entity: uuid }
const access = z.strictObject({ ...accessPair, mode: accessMode })
const entity = z.strictObject({ name: text, fields: text, constraint: text })
const example = z.strictObject({
  feature: z.union([uuid, z.literal("")]),
  kind: z.enum(["normal", "edge", "invalid"]),
  input: text,
  expected: text,
})
const task = z.strictObject({ action: text, proof: text, done: z.boolean() })
const row = { id: uuid }
export const testExampleSchema = example.extend(row)
const groups = ["features", "entities", "cases", "week"] as const
export type Group = (typeof groups)[number]
export const blueprintSchema = z
  .strictObject({
    key: uuid,
    track,
    origin: reference.optional(),
    // A student starting from a blank sheet can select a reference without
    // importing any example fields. A seeded design always retains its origin.
    reading: reference.optional(),
    overview,
    features: z.array(feature.extend(row)),
    entities: z.array(entity.extend(row)),
    access: z.array(access).default([]),
    cases: z.array(testExampleSchema),
    week: z.array(task.extend(row)),
  })
  .refine(
    (b) =>
      !(b.origin && b.reading) &&
      groups.every((g) => new Set(b[g].map((r) => r.id)).size === b[g].length) &&
      new Set(b.access.map((a) => a.feature + "/" + a.entity)).size === b.access.length &&
      b.access.every(
        (a) =>
          b.features.some((f) => a.feature === f.id) && b.entities.some((e) => a.entity === e.id),
      ) &&
      b.cases.every((c) => !c.feature || b.features.some((f) => f.id === c.feature)),
  )
export type Blueprint = z.infer<typeof blueprintSchema>
export type Feature = Blueprint["features"][number]
export type Entity = Blueprint["entities"][number]
export type TestExample = Blueprint["cases"][number]
export type WeekTask = Blueprint["week"][number]
export function newFeature(): Feature {
  return {
    id: crypto.randomUUID(),
    name: "",
    priority: "first",
    module: "",
    logic: "",
    deferral: "",
  }
}
export function newEntity(): Entity {
  return { id: crypto.randomUUID(), name: "", fields: "", constraint: "" }
}
export function newExample(feature = "", kind: TestExample["kind"] = "normal"): TestExample {
  return { id: crypto.randomUUID(), feature, kind, input: "", expected: "" }
}
export function newTask(action = "", proof = ""): WeekTask {
  return { id: crypto.randomUUID(), action, proof, done: false }
}
export function ownBlueprint(title: string, track: Track): Blueprint {
  const first = newFeature()
  return blueprintSchema.parse({
    key: crypto.randomUUID(),
    track,
    overview: {
      title: title.trim(),
      audience: "",
      goal: "",
      difference: "",
      stack: "",
      reason: "",
      contract: "",
      failure: "",
      ask: "",
      aiUse: "",
    },
    features: [first],
    entities: [newEntity()],
    cases: [newExample(first.id), newExample(first.id, "edge")],
    week: [newTask(), newTask(), newTask()],
  })
}
export function copyBlueprint(b: Blueprint): Blueprint {
  const name = b.overview.title.trim() || "未命名方案"
  return {
    ...b,
    key: crypto.randomUUID(),
    overview: {
      ...b.overview,
      title: "副本 · " + name.slice(0, 85).replace(/[\uD800-\uDBFF]$/, ""),
    },
    week: b.week.map((t) => ({ ...t, done: false })),
  }
}

const replacement = z.strictObject({
  id: uuid,
  before: task.optional(),
  action: text,
  proof: text,
})
export type Replacement = z.infer<typeof replacement>
const editSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("overview"), patch: overview.partial() }),
  z.strictObject({ kind: z.literal("track"), value: track }),
  z.strictObject({ kind: z.literal("reading"), value: reference.nullable() }),
  z.strictObject({ kind: z.literal("features"), id: uuid, patch: feature.partial() }),
  z.strictObject({ kind: z.literal("entities"), id: uuid, patch: entity.partial() }),
  z.strictObject({ kind: z.literal("access"), ...accessPair, mode: accessMode.nullable() }),
  z.strictObject({ kind: z.literal("cases"), id: uuid, patch: example.partial() }),
  z.strictObject({ kind: z.literal("week"), id: uuid, patch: task.omit({ done: true }).partial() }),
  z.strictObject({
    kind: z.literal("check"),
    id: uuid,
    action: text,
    proof: text,
    done: z.boolean(),
  }),
  z.strictObject({ kind: z.literal("addFeature"), value: feature.extend(row) }),
  z.strictObject({ kind: z.literal("addEntity"), value: entity.extend(row) }),
  z.strictObject({ kind: z.literal("addCase"), value: testExampleSchema }),
  z.strictObject({ kind: z.literal("reschedule"), changes: z.array(replacement).min(1).max(3) }),
  z.strictObject({ kind: z.literal("addTask"), value: task.extend(row) }),
  z.strictObject({ kind: z.literal("remove"), group: z.enum(groups), id: uuid }),
])
export type DesignEdit = z.infer<typeof editSchema>
export const blueprintActions = [
  z.strictObject({
    type: z.literal("createDesign"),
    value: blueprintSchema,
    copiedFrom: uuid.optional(),
  }),
  z.strictObject({ type: z.literal("editDesign"), key: uuid, edit: editSchema }),
  z.strictObject({ type: z.literal("deleteDesign"), key: uuid }),
] as const

// Journal actions target stable row IDs rather than array positions. A stale
// tab cannot restore a deleted row or silently reassign someone else's test.
export function revise(b: Blueprint, e: DesignEdit): Blueprint {
  switch (e.kind) {
    case "overview":
      return { ...b, overview: { ...b.overview, ...e.patch } }
    case "track":
      return { ...b, track: e.value }
    case "reading":
      return b.origin ? b : { ...b, reading: e.value ?? undefined }
    case "access": {
      if (
        !b.features.some((f) => f.id === e.feature) ||
        !b.entities.some((data) => data.id === e.entity)
      )
        return b
      const access = b.access.filter((a) => a.feature !== e.feature || a.entity !== e.entity)
      if (e.mode) access.push({ feature: e.feature, entity: e.entity, mode: e.mode })
      return { ...b, access }
    }
    case "remove":
      if (e.group === "features" && b.cases.some((c) => c.feature === e.id)) return b
      return {
        ...b,
        [e.group]: b[e.group].filter((r) => r.id !== e.id),
        access: b.access.filter(
          (a) =>
            !(
              (e.group === "features" && e.id === a.feature) ||
              (e.group === "entities" && e.id === a.entity)
            ),
        ),
      }
    case "reschedule": {
      // Re-check the whole selection inside the transaction. A stale preview
      // must not undo the student's changes in another tab or reopen a task.
      const week = [...b.week]
      if (new Set(e.changes.map((c) => c.id)).size !== e.changes.length) return b
      for (const { id, before, action, proof } of e.changes) {
        if (!action.trim() || !proof.trim()) return b
        const index = week.findIndex((t) => t.id === id)
        const prior = week[index]
        if (!before) {
          if (prior) return b
          week.push({ id, action, proof, done: false })
        } else {
          if (
            !prior ||
            before.done ||
            prior.done ||
            prior.action !== before.action ||
            prior.proof !== before.proof
          )
            return b
          week[index] = { id, action, proof, done: false }
        }
      }
      return { ...b, week }
    }
    case "week":
      return {
        ...b,
        week: b.week.map((r) => {
          if (r.id !== e.id) return r
          const updated = { ...r, ...e.patch }
          return r.action !== updated.action || r.proof !== updated.proof
            ? { ...updated, done: false }
            : r
        }),
      }
    case "features":
    case "entities":
    case "cases": {
      if (
        e.kind === "cases" &&
        e.patch.feature &&
        !b.features.some((f) => f.id === e.patch.feature)
      )
        return b
      return {
        ...b,
        [e.kind]: b[e.kind].map((r) => {
          if (r.id !== e.id) return r
          return { ...r, ...e.patch }
        }),
      }
    }
    case "check":
      return {
        ...b,
        week: b.week.map((r) =>
          r.id === e.id &&
          r.action === e.action &&
          r.proof === e.proof &&
          r.action.trim() &&
          r.proof.trim()
            ? { ...r, done: e.done }
            : r,
        ),
      }
    case "addCase":
      if (e.value.feature && !b.features.some((f) => f.id === e.value.feature)) return b
      return appendRow(b, "cases", e.value)
    case "addFeature":
      return appendRow(b, "features", e.value)
    case "addEntity":
      return appendRow(b, "entities", e.value)
    case "addTask":
      return appendRow(b, "week", e.value)
  }
}
function appendRow<G extends Group>(b: Blueprint, group: G, value: Blueprint[G][number]) {
  return b[group].some((r) => r.id === value.id) ? b : { ...b, [group]: [...b[group], value] }
}
