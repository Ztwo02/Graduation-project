import { z } from "zod"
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
})
export type Draft = z.infer<typeof draftSchema>
export type Shelf = z.infer<typeof schema>
export const emptyShelf = (): Shelf => ({
  saved: [],
  compared: [],
  notes: {},
  drafts: {},
  aiAssisted: [],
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
  z.strictObject({ type: z.literal("assisted"), id }),
  z.strictObject({ type: z.literal("reset") }),
])
export type ShelfChange = z.infer<typeof changeSchema>
export const pendingSchema = z.array(changeSchema)
export const noteLimit = 180
export function draftFor(d: Direction, aiAssisted = false): Draft {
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
    aiUse: aiAssisted ? "使用千问辅助筛选选题方向，已由本人确认筛选条件。" : "",
  }
}
// Seed only on an explicit action. Blank fields in a saved draft are intentional.
export function studyDraft(d: Direction, assisted = false): Draft {
  return { ...draftFor(d, assisted), ask: d.route?.mentor ?? "" }
}
export function changeShelf(s: Shelf, c: ShelfChange): Shelf {
  switch (c.type) {
    case "reset":
      return emptyShelf()
    case "assisted":
      return s.aiAssisted.includes(c.id) ? s : { ...s, aiAssisted: [...s.aiAssisted, c.id] }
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
