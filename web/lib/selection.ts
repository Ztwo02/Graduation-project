import { z } from "zod"
import type { Catalog, Constraints, Direction } from "./model"
import { matchDirections } from "./match"
export const angles = {
  scope: "最小范围",
  method: "怎么验证",
  firstWeek: "第一周",
  fallback: "备选方案",
  deliverable: "预期成果",
} as const
export const selectedSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{2,60}$/),
  angle: z.enum(anglesKeys()),
})
function anglesKeys() {
  return Object.keys(angles) as [keyof typeof angles, ...(keyof typeof angles)[]]
}
export type Choice = z.infer<typeof selectedSchema>
export const issues = {
  unavailable: "服务暂时不可用，已改用本地匹配。",
  invalid: "模型给出的编号或格式未通过核对，已改用本地匹配。",
  quota: "本轮模型额度已用完，已改用本地匹配。",
  disabled: "当前未开启模型，已改用本地匹配。",
  limited: "请求较密，请稍等片刻。已改用本地匹配。",
}
export type Issue = keyof typeof issues
export type Mode = { via: "ai" | "rules"; issue?: Issue }
export type Ranking = Mode & { items: Choice[] }

export function validatedRank(raw: unknown, candidates: Direction[], focus?: string): Choice[] {
  const items = z.array(selectedSchema).max(3).parse(raw)
  if (items.length !== Math.min(3, candidates.length)) throw Error("返回条数不符")
  const ids = new Set(candidates.map((d) => d.id))
  if (new Set(items.map((i) => i.id)).size !== items.length || items.some((i) => !ids.has(i.id)))
    throw Error("无效方向编号")
  const anchor = focus ? candidates.find((d) => d.workIds[0] === focus) : undefined
  if (anchor && anchor.id !== items[0]?.id) throw Error("首选作品未保留")
  return items
}
export function suggestions(catalog: Catalog, c: Constraints): Choice[] {
  return matchDirections(catalog, c).map((d) => ({
    id: d.id,
    angle: c.weeks && d.weeks[1] > c.weeks ? "scope" : c.excluded?.length ? "method" : "firstWeek",
  }))
}
const feedSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("meta"),
    via: z.enum(["ai", "rules"]),
    issue: z.enum(Object.keys(issues) as [Issue, ...Issue[]]).optional(),
  }),
  z.strictObject({ type: z.literal("item"), value: selectedSchema }),
  z.strictObject({ type: z.literal("end") }),
])
export type Feed = z.infer<typeof feedSchema>
export async function* readFeed(response: Response): AsyncGenerator<Feed> {
  if (!response.ok || !response.body) throw Error("服务未响应")
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = "",
    count = 0,
    meta = false,
    ended = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += value
      if (buffer.length > 8192) throw Error("响应过长")
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        if (!line.trim()) continue
        const event = feedSchema.parse(JSON.parse(line))
        if (ended || (!meta && event.type !== "meta") || (meta && event.type === "meta"))
          throw Error("流顺序有误")
        if (event.type === "item" && ++count > 3) throw Error("过多条目")
        if (event.type === "meta") meta = true
        if (event.type === "end") ended = true
        yield event
      }
    }
    if (!ended || buffer.trim()) throw Error("响应不完整")
  } finally {
    await reader.cancel().catch(() => {})
  }
}
