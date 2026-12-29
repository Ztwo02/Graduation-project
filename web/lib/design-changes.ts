import { z } from "zod"
import { revise, testExampleSchema, type Blueprint } from "./blueprint"
import type { Service } from "./services"

// The model can never address these browser-local IDs. A user action binds
// the reviewed field to an existing row and compares it again at commit.
const uuid = z.string().uuid()
const text = z.string().max(320)
const service = z.enum(["openai", "qwen"])
const targetSchema = z.discriminatedUnion("group", [
  z.strictObject({
    group: z.literal("overview"),
    field: z.enum([
      "title",
      "audience",
      "goal",
      "difference",
      "stack",
      "reason",
      "contract",
      "failure",
    ]),
  }),
  z.strictObject({
    group: z.literal("features"),
    id: uuid,
    field: z.enum(["name", "module", "logic", "deferral"]),
  }),
  z.strictObject({
    group: z.literal("entities"),
    id: uuid,
    field: z.enum(["name", "fields", "constraint"]),
  }),
  z.strictObject({
    group: z.literal("cases"),
    id: uuid,
    feature: z.union([uuid, z.literal("")]),
    kind: testExampleSchema.shape.kind,
    field: z.enum(["input", "expected"]),
  }),
  z.strictObject({ group: z.literal("week"), id: uuid, field: z.enum(["action", "proof"]) }),
])
export type ReviewTarget = z.infer<typeof targetSchema>
export const fieldLimit = (t: ReviewTarget) => (t.field === "title" ? 90 : 320)
const patchSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("text"), target: targetSchema, before: text, after: text }),
  z.strictObject({ kind: z.literal("example"), value: testExampleSchema }),
  z.strictObject({ kind: z.literal("defer"), id: uuid, name: text, before: text, after: text }),
])
export type ReviewPatch = z.infer<typeof patchSchema>
const change = z.strictObject({
  id: uuid,
  source: z.enum(["local", "openai", "qwen"]),
  patch: patchSchema,
})
export type AcceptedEdit = z.infer<typeof change>
export const maxEdits = 20
export const recordSchema = z.strictObject({
  services: z.array(service).max(2),
  changes: z.array(change).max(maxEdits),
})
export type ReviewRecord = z.infer<typeof recordSchema>
export const emptyRecord = (): ReviewRecord => ({ services: [], changes: [] })
export const reviewActions = [
  z.strictObject({ type: z.literal("designConsulted"), key: uuid, service }),
  z.strictObject({ type: z.literal("acceptReview"), key: uuid, edit: change }),
  z.strictObject({ type: z.literal("undoReview"), key: uuid, id: uuid }),
  z.strictObject({ type: z.literal("forgetEdits"), key: uuid, ids: z.array(uuid).max(maxEdits) }),
] as const

export function fieldValue(b: Blueprint, t: ReviewTarget): string | undefined {
  switch (t.group) {
    case "overview":
      return b.overview[t.field]
    case "features": {
      const f = b.features.find((r) => r.id === t.id)
      if (
        !f ||
        (t.field === "logic" && f.priority !== "first") ||
        (t.field === "deferral" && f.priority === "first")
      )
        return
      return f[t.field]
    }
    case "entities":
      return b.entities.find((r) => r.id === t.id)?.[t.field]
    case "cases":
      return b.cases.find((r) => r.id === t.id && r.feature === t.feature && r.kind === t.kind)?.[
        t.field
      ]
    case "week":
      return b.week.find((r) => r.id === t.id && !r.done)?.[t.field]
  }
}
export function sameField(a: ReviewTarget, b: ReviewTarget) {
  return (
    a.group === b.group &&
    a.field === b.field &&
    (a.group === "overview" || (b.group !== "overview" && a.id === b.id))
  )
}

// The same operation checks availability in the preview and transaction.
// Reversing only the touched field protects subsequent edits in other tabs.
export function patchDesign(
  b: Blueprint,
  patch: ReviewPatch,
  reverse = false,
): Blueprint | undefined {
  if (patch.kind === "example") {
    const v = patch.value
    const prior = b.cases.find((c) => c.id === v.id)
    if (reverse) {
      if (
        prior &&
        prior.feature === v.feature &&
        prior.kind === v.kind &&
        prior.input === v.input &&
        prior.expected === v.expected
      )
        return revise(b, { kind: "remove", group: "cases", id: v.id })
      return
    }
    if (
      prior ||
      !v.input.trim() ||
      !v.expected.trim() ||
      !b.features.some((f) => f.id === v.feature && f.priority === "first") ||
      b.cases.some((c) => c.feature === v.feature && c.input.trim() === v.input.trim())
    )
      return
    return revise(b, { kind: "addCase", value: v })
  }
  const expected = reverse ? patch.after : patch.before
  const value = reverse ? patch.before : patch.after
  if (
    !patch.after.trim() ||
    (patch.after.trim() === patch.before.trim() && patch.kind === "text") ||
    value.length > 320
  )
    return
  if (patch.kind === "defer") {
    const row = b.features.find((f) => f.id === patch.id)
    if (
      !row ||
      row.name !== patch.name ||
      row.deferral !== expected ||
      row.priority !== (reverse ? "later" : "first") ||
      (!reverse && b.features.filter((f) => f.priority === "first").length < 2)
    )
      return
    return revise(b, {
      kind: "features",
      id: patch.id,
      patch: { priority: reverse ? "first" : "later", deferral: value },
    })
  }
  const t = patch.target
  if (fieldValue(b, t) !== expected || value.length > fieldLimit(t)) return
  switch (t.group) {
    case "overview":
      return revise(b, { kind: "overview", patch: { [t.field]: value } })
    case "features":
      return revise(b, { kind: "features", id: t.id, patch: { [t.field]: value } })
    case "entities":
      return revise(b, { kind: "entities", id: t.id, patch: { [t.field]: value } })
    case "cases":
      return revise(b, { kind: "cases", id: t.id, patch: { [t.field]: value } })
    case "week":
      return revise(b, { kind: "week", id: t.id, patch: { [t.field]: value } })
  }
}
export function withCredit(record: ReviewRecord, service: Service): ReviewRecord {
  return record.services.includes(service)
    ? record
    : { ...record, services: [...record.services, service] }
}
