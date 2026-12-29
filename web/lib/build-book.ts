import { z } from "zod"
import { testExampleSchema, type Blueprint } from "./blueprint"

// This record has its own IndexedDB key. No implementation, evidence or draft
// belongs to a blueprint, a reference, an AI request or a second design.
const id = z.string().uuid()
const line = z.string().max(320)
const timestamp = z.int().min(1).max(8640000000000000)
const batch = z.int().positive()
const types = ["TEXT", "INTEGER", "REAL", "BOOLEAN", "DATE", "DATETIME", "JSON", "BLOB"] as const
export const columnTypes = z.enum(types)
export const keyNames = {
  primary: "主键",
  required: "必填",
  unique: "唯一且必填",
  optional: "可空",
} as const
const column = z.strictObject({
  id,
  name: line,
  type: columnTypes,
  role: z.enum(Object.keys(keyNames) as (keyof typeof keyNames)[]),
  target: z.union([id, z.literal("")]),
})
const table = z.strictObject({
  entity: id,
  name: line,
  columns: z.array(column),
  rule: line,
})
export const verbs = z.enum(["CALL", "GET", "POST", "PUT", "PATCH", "DELETE"])
const endpoint = z.strictObject({
  id,
  feature: id,
  method: verbs,
  path: line,
  request: line,
  response: line,
  error: line,
})
const task = z.strictObject({
  id,
  action: line,
  proof: line,
  done: z.boolean(),
  repair: id.optional(),
})
const unit = z.strictObject({
  feature: id,
  name: line,
  module: line,
  batch,
  epoch: z.int().nonnegative(),
  tasks: z.array(task),
})
const note = z.strictObject({
  test: testExampleSchema,
  edition: z.int().positive(),
  epoch: z.int().nonnegative(),
  actual: line,
  evidence: line,
  outcome: z.enum(["", "pass", "fail"]),
})
const attempt = note
  .extend({
    id,
    at: timestamp,
    outcome: z.enum(["pass", "fail"]),
    module: line,
    name: line,
    batch,
    previous: id.optional(),
    change: line.optional(),
  })
  .refine(
    (a) => a.actual.trim() && a.evidence.trim() && a.test.input.trim() && a.test.expected.trim(),
  )
const signoff = z.strictObject({ batch, at: timestamp, runs: z.array(id).min(1) })
const drafts = z.record(id, note)
const unique = (keys: (string | number)[]) => new Set(keys).size === keys.length
export const bookSchema = z
  .strictObject({
    revision: id,
    basis: z.string(),
    edition: z.int().positive(),
    ready: z.int().min(0).max(2),
    tables: z.array(table),
    endpoints: z.array(endpoint),
    units: z.array(unit),
    drafts,
    runs: z.array(attempt),
    approvals: z.array(signoff),
  })
  .refine(
    (p) =>
      unique(p.tables.map((t) => t.entity)) &&
      unique(p.tables.flatMap((t) => t.columns.map((c) => c.id))) &&
      unique(p.endpoints.map((a) => a.id)) &&
      unique(p.units.map((f) => f.feature)) &&
      unique(p.units.flatMap((f) => f.tasks.map((t) => t.id))) &&
      unique(p.runs.map((r) => r.id)) &&
      unique(p.approvals.map((a) => a.batch)) &&
      Object.entries(p.drafts).every(([key, n]) => key === n.test.id),
  )
export type Book = z.infer<typeof bookSchema>
export type Table = z.infer<typeof table>
export type Column = z.infer<typeof column>
export type Endpoint = z.infer<typeof endpoint>
export type Unit = z.infer<typeof unit>
export type Job = z.infer<typeof task>
export type Run = z.infer<typeof attempt>
export type Observation = z.infer<typeof note>
export type Outline = Pick<Book, "tables" | "endpoints" | "units">

const outline = z.strictObject({
  tables: z.array(table),
  endpoints: z.array(endpoint),
  units: z.array(unit),
  basis: z.string(),
})
// Only journal the affected row, even if a design has a long test history.
// The revision also guards destructive edits and a second tab's late replay.
export const buildAction = z.strictObject({
  type: z.literal("implement"),
  key: id,
  before: id.nullable(),
  revision: id,
  edit: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("start"), value: outline }),
    z.strictObject({ kind: z.literal("clear") }),
    z.strictObject({ kind: z.literal("table"), value: table }),
    z.strictObject({ kind: z.literal("endpoint"), value: endpoint }),
    z.strictObject({ kind: z.literal("addEndpoint"), value: endpoint }),
    z.strictObject({ kind: z.literal("removeEndpoint"), id }),
    z.strictObject({ kind: z.literal("confirm"), stage: z.enum(["tables", "endpoints"]) }),
    z.strictObject({ kind: z.literal("batch"), feature: id, batch }),
    z.strictObject({
      kind: z.literal("job"),
      feature: id,
      id,
      patch: task.pick({ action: true, proof: true, done: true }).partial(),
    }),
    z.strictObject({ kind: z.literal("addJob"), feature: id, value: task }),
    z.strictObject({ kind: z.literal("removeJob"), feature: id, id }),
    z.strictObject({ kind: z.literal("moveJob"), feature: id, id, down: z.boolean() }),
    z.strictObject({ kind: z.literal("observe"), value: note }),
    z.strictObject({ kind: z.literal("discard"), id }),
    z.strictObject({ kind: z.literal("record"), id, at: timestamp }),
    z.strictObject({ kind: z.literal("sign"), batch, at: timestamp, runs: z.array(id) }),
    z.strictObject({ kind: z.literal("reopen"), batch }),
  ]),
})
export type BuildAction = z.infer<typeof buildAction>
export type BuildEdit = BuildAction["edit"]

// Input or expectation edits are checked per test, so a new boundary case
// does not invalidate every other observation. Personal notes stay out.
export function buildBasis(b: Blueprint) {
  const features = b.features.filter((f) => f.priority === "first")
  return JSON.stringify({
    stack: [b.track, b.overview.stack],
    features: features.map((f) => [f.id, f.name, f.module, f.logic]),
    data: b.entities.map((e) => [e.id, e.name, e.fields, e.constraint]),
    access: b.access
      .filter((a) => features.some((f) => f.id === a.feature))
      .map((a) => [a.feature, a.entity, a.mode])
      .sort(),
    contract: [b.overview.contract, b.overview.failure],
  })
}
// A matching source snapshot alone cannot make a partial restore editable.
// Rebuild only the missing rows, retaining the student’s other edits.
export function matchesBuild(b: Blueprint, p: Outline & { basis: string }) {
  if (p.basis !== buildBasis(b)) return false
  const features = b.features.filter((f) => f.priority === "first")
  return !!(
    features.length &&
    b.entities.length &&
    b.entities.every((e) => p.tables.some((t) => t.entity === e.id)) &&
    features.every(
      (f) =>
        p.units.some((u) => u.feature === f.id && u.name === f.name && u.module === f.module) &&
        p.endpoints.some((a) => a.feature === f.id),
    )
  )
}
export function activeBook(b: Blueprint, p: Outline): Outline {
  const active = new Set(b.features.filter((f) => f.priority === "first").map((f) => f.id))
  return {
    tables: p.tables.filter((t) => b.entities.some((e) => e.id === t.entity)),
    endpoints: p.endpoints.filter((a) => active.has(a.feature)),
    units: p.units.filter((u) => active.has(u.feature)),
  }
}
export function blankColumn(name = ""): Column {
  return { id: crypto.randomUUID(), name, type: "TEXT", role: "required", target: "" }
}
export function blankEndpoint(feature: string): Endpoint {
  return {
    id: crypto.randomUUID(),
    feature,
    method: "CALL",
    path: "",
    request: "",
    response: "",
    error: "",
  }
}
export function newJob(action = "", proof = "", repair?: string): Job {
  return { id: crypto.randomUUID(), action, proof, done: false, ...(repair ? { repair } : {}) }
}
