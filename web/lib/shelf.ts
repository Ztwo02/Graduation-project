import { z } from "zod"
import { bookSchema, buildAction } from "./build-book"
import { applyBuild } from "./build-apply"
import {
  emptyRecord,
  maxEdits,
  patchDesign,
  recordSchema,
  reviewActions,
  withCredit,
} from "./design-changes"
import { blueprintActions, blueprintSchema, revise } from "./blueprint"
import { notebookSchema, notebookChange, editNotebook } from "./notebook"
import { entrySchema, projectSchema } from "./projects"
import { combined, creditFor, type Assistance } from "./services"
import { period, price, type Direction } from "./model"

export const formFields = [
  { key: "title", label: "暂定题目", limit: 38, rows: 1 },
  { key: "question", label: "想解决的问题", limit: 90, rows: 2 },
  {
    key: "difference",
    label: "我的不同之处",
    limit: 100,
    rows: 2,
    placeholder: "换一个对象、场景或方法，我能做出哪一点不同？",
  },
  { key: "scope", label: "最小范围", limit: 100, rows: 2 },
  { key: "deliverable", label: "预期成果", limit: 70, rows: 2 },
  { key: "method", label: "方法与验证", limit: 140, rows: 3 },
  { key: "schedule", label: "时间与资源", limit: 96, rows: 2 },
  { key: "risk", label: "风险与备选方案", limit: 100, rows: 2 },
  {
    key: "ask",
    label: "想请导师确认",
    limit: 86,
    rows: 2,
    placeholder: "例如，能否只测试一类用户？学校对样本有何要求？",
  },
  {
    key: "aiUse",
    label: "AI 使用说明",
    limit: 78,
    rows: 2,
    placeholder: "按实际使用情况填写。没用过可写“未使用”。",
  },
] as const
const paragraph = z.string().max(5000)
const draftSchema = z.strictObject({
  title: paragraph,
  question: paragraph,
  difference: paragraph,
  scope: paragraph,
  deliverable: paragraph,
  method: paragraph,
  schedule: paragraph,
  risk: paragraph,
  ask: paragraph,
  aiUse: paragraph,
})
const id = z.string().regex(/^[a-z0-9-]{2,60}$/)
const schema = z.strictObject({
  saved: z.array(id),
  compared: z.array(id).max(3),
  notes: z.record(id, paragraph),
  drafts: z.record(id, draftSchema),
  aiAssisted: z.array(id).default([]),
  openaiAssisted: z.array(id).default([]),
  projects: z.array(projectSchema).default([]),
  notebooks: z.record(z.string().uuid(), notebookSchema).default({}),
  recentProject: z.string().uuid().optional(),
  builds: z.record(z.string().uuid(), bookSchema).default({}),
  designReviews: z.record(z.string().uuid(), recordSchema).default({}),
  designs: z
    .array(blueprintSchema)
    .refine((items) => new Set(items.map((item) => item.key)).size === items.length)
    .default([]),
})
export type Draft = z.infer<typeof draftSchema>
export type Shelf = z.infer<typeof schema>
export const emptyShelf = (): Shelf => ({
  saved: [],
  compared: [],
  notes: {},
  drafts: {},
  aiAssisted: [],
  openaiAssisted: [],
  projects: [],
  notebooks: {},
  designs: [],
  builds: {},
  designReviews: {},
})
export const readShelf = (value: unknown) =>
  value === undefined ? emptyShelf() : schema.parse(value)
const changeSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.enum(["save", "compare"]), id, on: z.boolean() }),
  z.strictObject({ type: z.literal("note"), id, value: paragraph }),
  z.strictObject({
    type: z.literal("draft"),
    id,
    value: draftSchema,
    field: draftSchema.keyof().optional(),
  }),
  z.strictObject({ type: z.literal("start"), id, value: draftSchema }),
  z.strictObject({ type: z.literal("schedule"), id, before: paragraph, value: paragraph }),
  z.strictObject({ type: z.literal("discard"), id }),
  z.strictObject({
    type: z.literal("assisted"),
    id,
    service: z.enum(["openai", "qwen"]).optional(),
    project: z.string().uuid().optional(),
  }),
  ...blueprintActions,
  buildAction,
  ...reviewActions,
  notebookChange,
  z.strictObject({ type: z.literal("project"), value: projectSchema }),
  z.strictObject({
    type: z.literal("entry"),
    key: z.string().uuid(),
    field: entrySchema.keyof(),
    value: z.string().max(180),
  }),
  z.strictObject({
    type: z.literal("tick"),
    key: z.string().uuid(),
    week: z.int().min(1).max(104),
    on: z.boolean(),
  }),
  z.strictObject({ type: z.literal("removeProject"), key: z.string().uuid() }),
  z.strictObject({
    type: z.literal("apply"),
    id,
    before: draftSchema,
    value: draftSchema,
    fields: z.array(draftSchema.keyof()).min(1).max(10),
  }),
  z.strictObject({ type: z.literal("reset") }),
])
export type ShelfChange = z.infer<typeof changeSchema>
export const pendingSchema = z.array(changeSchema)
export const noteLimit = 180
export function assistance(s: Shelf, id: string): Assistance {
  return combined(
    s.aiAssisted.includes(id) ? "千问" : false,
    s.openaiAssisted.includes(id) ? "OpenAI" : false,
  )
}
export function draftFor(d: Direction, aiAssisted: Assistance = false): Draft {
  return {
    title: d.title,
    question: d.question,
    difference: "",
    scope: d.scope,
    deliverable: d.deliverable,
    method: d.method + d.measure,
    schedule: [period(d), price(d), d.firstWeek].join("。"),
    risk: d.risk + d.fallback,
    ask: "",
    aiUse: aiAssisted
      ? "使用" + creditFor(aiAssisted) + "辅助梳理选题或复盘思路，具体用途由本人补充。"
      : "",
  }
}
// Seed only on an explicit action. Blank fields in a saved draft are intentional.
export function studyDraft(d: Direction, assisted: Assistance = false): Draft {
  return { ...draftFor(d, assisted), ask: d.route?.mentor ?? "" }
}
export function changeShelf(s: Shelf, c: ShelfChange): Shelf {
  switch (c.type) {
    case "reset":
      return emptyShelf()
    case "assisted": {
      const field = c.service === "openai" ? "openaiAssisted" : "aiAssisted"
      let next = s
      if (c.project) {
        const target = s.projects.find((p) => p.key === c.project && p.direction === c.id)
        if (!target) return s
        const source = c.service === "openai" ? "OpenAI" : "千问"
        const credit = combined(target.aided, source)
        const aided = credit === true ? "千问" : credit
        if (aided !== target.aided)
          next = { ...s, projects: s.projects.map((p) => (p === target ? { ...p, aided } : p)) }
      }
      return s[field].includes(c.id) ? next : { ...next, [field]: [...s[field], c.id] }
    }
    case "createDesign": {
      if (s.designs.some((b) => b.key === c.value.key)) return s
      const origin = c.copiedFrom && s.designReviews[c.copiedFrom]
      const designReviews =
        origin && origin.services.length
          ? { ...s.designReviews, [c.value.key]: { services: origin.services, changes: [] } }
          : s.designReviews
      return { ...s, designReviews, designs: [c.value, ...s.designs] }
    }
    case "designConsulted":
    case "acceptReview":
    case "undoReview":
    case "forgetEdits": {
      const current = s.designs.find((b) => b.key === c.key)
      if (!current) return s
      const record = s.designReviews[c.key] ?? emptyRecord()
      let log = record,
        designs = s.designs
      if (c.type === "designConsulted") log = withCredit(record, c.service)
      else if (c.type === "forgetEdits") {
        log = { ...record, changes: record.changes.filter((change) => !c.ids.includes(change.id)) }
      } else {
        const undo = c.type === "undoReview"
        const item = undo ? record.changes.find((change) => change.id === c.id) : c.edit
        if (!item || (!undo && record.changes.some((change) => change.id === item.id))) return s
        // Model replies may only propose one text change. Adding a test or
        // deferring a feature are explicit local decisions.
        if (item.source !== "local" && item.patch.kind !== "text") return s
        const next = patchDesign(current, item.patch, undo)
        if (!next) return s
        designs = s.designs.map((b) => (b === current ? next : b))
        const changes = undo
          ? record.changes.filter((change) => change.id !== item.id)
          : [item, ...record.changes].slice(0, maxEdits)
        log = { ...record, changes }
        if (item.source !== "local") log = withCredit(log, item.source)
      }
      if (log === record) return s
      const designReviews = { ...s.designReviews }
      if (log.changes.length || log.services.length) designReviews[c.key] = log
      else delete designReviews[c.key]
      return { ...s, designs, designReviews }
    }
    case "editDesign": {
      const current = s.designs.find((b) => b.key === c.key)
      if (!current) return s
      const next = revise(current, c.edit)
      return next === current
        ? s
        : { ...s, designs: s.designs.map((b) => (b === current ? next : b)) }
    }
    case "implement": {
      const b = s.designs.find((b) => b.key === c.key)
      if (!b) return s
      const before = s.builds[c.key]
      const book = applyBuild(b, before, c)
      if (book === before) return s
      const builds = { ...s.builds }
      if (book) builds[c.key] = book
      else delete builds[c.key]
      return { ...s, builds }
    }
    case "deleteDesign": {
      const builds = { ...s.builds }
      delete builds[c.key]
      const designReviews = { ...s.designReviews }
      delete designReviews[c.key]
      return { ...s, builds, designReviews, designs: s.designs.filter((b) => b.key !== c.key) }
    }
    case "trial": {
      const current = s.projects.find((p) => p.key === c.key)
      if (!current) return s
      const result = editNotebook(current, s.notebooks[c.key], c.edit)
      if (!result) return s
      return {
        ...s,
        recentProject: c.key,
        projects: s.projects.map((p) => (p === current ? result.project : p)),
        notebooks: { ...s.notebooks, [c.key]: result.book },
      }
    }
    case "project":
      return s.projects.some((p) => p.key === c.value.key)
        ? s
        : { ...s, recentProject: c.value.key, projects: [c.value, ...s.projects] }
    case "entry":
    case "tick":
    case "removeProject": {
      if (!s.projects.some((p) => p.key === c.key)) return s
      if (c.type === "removeProject") {
        const notebooks = { ...s.notebooks }
        delete notebooks[c.key]
        const projects = s.projects.filter((p) => p.key !== c.key)
        return {
          ...s,
          notebooks,
          projects,
          recentProject: c.key === s.recentProject ? projects[0]?.key : s.recentProject,
        }
      }
      const projects = s.projects.map((p) => {
        if (p.key !== c.key) return p
        if (c.type === "entry") return { ...p, record: { ...p.record, [c.field]: c.value } }
        const progress = new Set(p.progress)
        if (c.on) progress.add(c.week)
        else progress.delete(c.week)
        return { ...p, progress: [...progress].sort((a, b) => a - b) }
      })
      return { ...s, recentProject: c.key, projects }
    }
    case "apply": {
      // Apply a student's explicit selection atomically, never overwrite a
      // more recent change from a different tab or restore a deleted draft.
      const draft = s.drafts[c.id]
      if (!draft || c.fields.some((k) => draft[k] !== c.before[k])) return s
      const merged = { ...draft }
      for (const k of c.fields) merged[k] = c.value[k]
      return { ...s, drafts: { ...s.drafts, [c.id]: merged } }
    }
    case "save":
    case "compare": {
      const key = c.type === "save" ? "saved" : "compared"
      const items = s[key]
      if (c.on && (items.includes(c.id) || (key === "compared" && items.length >= 3))) return s
      return { ...s, [key]: c.on ? [...items, c.id] : items.filter((k) => k !== c.id) }
    }
    case "note": {
      const notes = { ...s.notes }
      if (c.value.length) notes[c.id] = c.value
      else delete notes[c.id]
      return { ...s, notes }
    }
    // Recheck inside the IndexedDB transaction and on journal replay. A second
    // window might have saved, edited or cleared the draft after the preview.
    case "start":
      return s.drafts[c.id] ? s : { ...s, drafts: { ...s.drafts, [c.id]: c.value } }
    case "schedule": {
      const before = s.drafts[c.id]
      if (!before || before.schedule !== c.before) return s
      return { ...s, drafts: { ...s.drafts, [c.id]: { ...before, schedule: c.value } } }
    }
    case "draft": {
      const before = s.drafts[c.id]
      const value = c.field && before ? { ...before, [c.field]: c.value[c.field] } : c.value
      return { ...s, drafts: { ...s.drafts, [c.id]: value } }
    }
    case "discard": {
      const drafts = { ...s.drafts }
      delete drafts[c.id]
      return { ...s, drafts }
    }
  }
}
