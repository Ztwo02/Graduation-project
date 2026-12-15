import {
  reportEdit,
  reportSchema,
  pairSchema,
  pairKey,
  sameReport,
  emptyReport,
  type Pair,
} from "./debrief"
import { z } from "zod"
import { entrySchema, type Project } from "./projects"

export const outcomes = {
  expected: "符合预期",
  different: "与预期不同",
  unsure: "还不能判断",
  blocked: "缺材料或许可",
} as const
export const outcomeSchema = z.enum(["expected", "different", "unsure", "blocked"])
export type Outcome = z.infer<typeof outcomeSchema>

const extrasSchema = z.strictObject({
  expectation: z.string().max(180),
  outcome: z.union([z.literal(""), outcomeSchema]),
  feedback: z.string().max(180),
  assignment: z.string().max(180),
  done: z.boolean(),
})
const key = z.string().uuid()
const trialId = z.union([z.literal("first"), key])
const identity = { id: trialId, no: z.int().positive() }
const trialSchema = entrySchema.extend({ ...identity, ...extrasSchema.shape })
export type Trial = z.infer<typeof trialSchema>

const draftList = z.array(z.strictObject({ pair: pairSchema, fields: reportSchema }))
export const notebookSchema = z
  .strictObject({
    first: extrasSchema,
    more: z.array(trialSchema.extend({ id: key, no: z.int().min(2) })),
    highWater: z.int().positive(),
    recent: trialId,
    reports: draftList.default([]),
  })
  .refine(
    ({ more, highWater, recent, reports }) =>
      new Set(reports.map((r) => pairKey(r.pair))).size === reports.length &&
      reports.every((r) => r.pair.every((i) => i === 1 || more.some((t) => t.no === i))) &&
      more.every((t, i) => t.no <= highWater && (!i || t.no > more[i - 1].no)) &&
      new Set(more.map((t) => t.id)).size === more.length &&
      (recent === "first" || more.some((t) => t.id === recent)),
  )
export type Notebook = z.infer<typeof notebookSchema>

const blankExtras = () => ({
  expectation: "",
  outcome: "" as const,
  feedback: "",
  assignment: "",
  done: false,
})
function fresh(): Notebook {
  return { first: blankExtras(), more: [], reports: [], highWater: 1, recent: "first" }
}
export const trialFields = [
  "material",
  "expectation",
  "result",
  "next",
  "feedback",
  "assignment",
] as const
export type TrialField = (typeof trialFields)[number]
const editSchema = z.discriminatedUnion("kind", [
  reportEdit,
  z.strictObject({ kind: z.literal("eraseReport"), pair: pairSchema, before: reportSchema }),
  z.strictObject({ kind: z.literal("append"), id: key }),
  z.strictObject({ kind: z.literal("suggest"), id: trialId, task: z.string().min(1).max(180) }),
  z.strictObject({
    kind: z.literal("write"),
    id: trialId,
    field: z.enum(trialFields),
    value: z.string().max(180),
  }),
  z.strictObject({ kind: z.literal("judge"), id: trialId, value: extrasSchema.shape.outcome }),
  z.strictObject({
    kind: z.literal("check"),
    id: trialId,
    assignment: extrasSchema.shape.assignment,
    on: z.boolean(),
  }),
  z.strictObject({ kind: z.literal("remove"), before: trialSchema, drafts: draftList.optional() }),
])
export const notebookChange = z.strictObject({ type: z.literal("trial"), key, edit: editSchema })
export type TrialEdit = z.infer<typeof editSchema>

// The v0.4 entry remains the single source of truth for the first observation.
// A notebook holds only its additional fields and subsequent attempts.
export function trialsFor(project: Project, book?: Notebook): Trial[] {
  const { first, more } = book ?? fresh()
  return [{ id: "first", no: 1, ...project.record, ...first }, ...more]
}
export function sameTrial(a: Trial, b: Trial) {
  return (
    a.id === b.id &&
    a.no === b.no &&
    a.done === b.done &&
    a.outcome === b.outcome &&
    trialFields.every((k) => a[k] === b[k])
  )
}
// A confirmation covers the exact trial AND any drafts it would erase.
export function removalFor(book: Notebook | undefined, before: Trial) {
  return {
    kind: "remove" as const,
    before,
    drafts: book?.reports.filter((r) => r.pair.includes(before.no)) ?? [],
  }
}
export function matchesRemoval(
  book: Notebook | undefined,
  current: Trial,
  action: Extract<TrialEdit, { kind: "remove" }>,
) {
  if (!sameTrial(current, action.before)) return false
  const proposals = action.drafts ?? []
  const { drafts } = removalFor(book, current)
  return (
    drafts.length === proposals.length &&
    drafts.every(
      (draft, i) =>
        pairKey(draft.pair) === pairKey(proposals[i].pair) &&
        sameReport(draft.fields, proposals[i].fields),
    )
  )
}
export function editNotebook(project: Project, previous: Notebook | undefined, edit: TrialEdit) {
  const book = previous ?? fresh()
  if (edit.kind === "append") {
    if (book.more.some((t) => t.id === edit.id)) return
    const no = book.highWater + 1
    const trial: Trial = { id: edit.id, no, material: "", result: "", next: "", ...blankExtras() }
    return {
      project,
      book: { ...book, highWater: no, recent: edit.id, more: [...book.more, trial] },
    }
  }
  if (edit.kind === "report" || edit.kind === "eraseReport") {
    const { pair } = edit
    if (!pair.every((n) => n === 1 || book.more.some((t) => t.no === n))) return
    const draft = reportFor(book, pair)
    const reports = book.reports.filter((r) => pairKey(r.pair) !== pairKey(pair))
    if (edit.kind === "eraseReport") {
      if (!sameReport(draft, edit.before)) return
    } else {
      const fields = { ...(draft ?? emptyReport()), [edit.field]: edit.value }
      if (Object.values(fields).some(Boolean)) reports.push({ pair, fields })
    }
    return { project, book: { ...book, reports } }
  }
  const id = edit.kind === "remove" ? edit.before.id : edit.id
  const current = trialsFor(project, book).find((t) => t.id === id)
  if (!current) return
  if (edit.kind === "remove") {
    if (!matchesRemoval(book, current, edit)) return
    const reports = book.reports.filter((r) => !r.pair.includes(current.no))
    if (id !== "first") {
      const more = book.more.filter((t) => t.id !== id)
      const recent = book.recent === id ? (more.at(-1)?.id ?? "first") : book.recent
      return { project, book: { ...book, reports, recent, more } }
    }
    return {
      project: { ...project, record: { material: "", result: "", next: "" } },
      book: { ...book, reports, first: blankExtras() },
    }
  }
  const row = { ...current }
  if (edit.kind === "write") {
    if (row[edit.field] === edit.value) return
    row[edit.field] = edit.value
    if (edit.field === "assignment") row.done = false
  }
  if (edit.kind === "suggest") {
    if (row.next) return
    row.next = edit.task
  }
  if (edit.kind === "judge") row.outcome = edit.value
  if (edit.kind === "check") {
    if (!row.assignment.trim() || row.assignment !== edit.assignment) return
    row.done = edit.on
  }
  if (id !== "first")
    return {
      project,
      book: { ...book, recent: id, more: book.more.map((t) => (t.id === id ? row : t)) },
    }
  const { material, result, next, expectation, outcome, feedback, assignment, done } = row
  return {
    project: { ...project, record: { material, result, next } },
    book: { ...book, recent: id, first: { expectation, outcome, feedback, assignment, done } },
  }
}

export function pendingTasks(rows: Trial[]) {
  return rows.filter((t) => t.assignment.trim() && !t.done).reverse()
}

export function reportFor(book: Notebook | undefined, pair: Pair) {
  return book?.reports.find((r) => pairKey(r.pair) === pairKey(pair))?.fields
}
