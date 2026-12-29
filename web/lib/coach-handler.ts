import { z } from "zod"
import { constraintsSchema, published, type Catalog } from "./model"
import { assessmentTurnSchema, requestLimit } from "./design-contract"
import { assessDesign } from "./design-agent"
import { sensitive, refusal } from "./coach"
import { advise, parseProfile, type ModelOptions } from "./provider"
import { reviewTurnSchema, turnSchema } from "./mentoring"
import { guideFor } from "./review"
import { reviewTrial, consult } from "./mentor-agent"
import type { Feed } from "./selection"

const consent = {
  service: z.enum(["qwen", "openai"]).default("qwen"),
  permitted: z.literal(true),
  consent: z.literal(true),
}
const requestSchema = z.discriminatedUnion("mode", [
  z.strictObject({
    ...consent,
    mode: z.literal("design"),
    service: z.enum(["openai", "qwen"]),
    turn: assessmentTurnSchema,
  }),
  z.strictObject({ ...consent, mode: z.literal("mentor"), turn: turnSchema }),
  z.strictObject({
    ...consent,
    service: z.enum(["openai", "qwen"]),
    mode: z.literal("review"),
    turn: reviewTurnSchema,
  }),
  z.strictObject({ ...consent, mode: z.literal("parse"), text: z.string().trim().min(1).max(180) }),
  z.strictObject({ ...consent, mode: z.literal("rank"), constraints: constraintsSchema }),
])
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }
const reject = (status: number) =>
  Response.json({ error: "请检查请求条件或改用本地匹配。" }, { status, headers })
async function bounded(request: Request) {
  if (!request.body) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let size = 0,
    raw = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > requestLimit) throw Error("过长")
      raw += decoder.decode(value, { stream: true })
    }
    return JSON.parse(raw + decoder.decode(), (key, value: unknown) => {
      if (key === "__proto__" || key === "constructor" || key === "prototype")
        throw new SyntaxError()
      return value
    }) as unknown
  } finally {
    await reader.cancel().catch(() => {})
  }
}
export function makeCoachHandler(load: () => Promise<Catalog>, options: ModelOptions) {
  return async (request: Request) => {
    const url = new URL(request.url)
    const origin = request.headers.get("origin")
    const host = request.headers.get("host") ?? url.host
    if (!origin || origin !== url.protocol + "//" + host) return reject(403)
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
      return reject(415)
    if (Number(request.headers.get("content-length")) > requestLimit) return reject(413)
    let value
    try {
      value = requestSchema.parse(await bounded(request))
    } catch {
      return reject(400)
    }
    // Old clients only offered Qwen consent. A provider change requires fresh consent.
    if (value.service !== (options.service ?? "qwen")) return reject(403)
    const requestOptions = { ...options, signal: request.signal }
    if (value.mode === "design")
      return Response.json(await assessDesign(value.turn, requestOptions), { headers })
    if (value.mode === "review") {
      const { turn } = value
      const d = published(await load()).directions.find((d) => d.id === turn.id)
      if (!d || !guideFor(d, turn.focus)) return reject(409)
      return Response.json(await reviewTrial(d, turn, requestOptions), { headers })
    }
    if (value.mode === "mentor") {
      const { turn } = value
      const text = turn.profile.conditions.interest ?? ""
      if (sensitive(text) || refusal(text)) return reject(422)
      const data = published(await load())
      const { pin, conditions } = turn.profile
      if (pin && !data.directions.some((d) => d.id === pin)) return reject(409)
      if (conditions.focus && !data.works.some((w) => w.id === conditions.focus)) return reject(409)
      const reply = await consult(data, turn, requestOptions)
      return Response.json(reply, { headers })
    }
    const raw = value.mode === "parse" ? value.text : (value.constraints.interest ?? "")
    if (sensitive(raw) || refusal(raw)) return reject(422)
    if (value.mode === "parse")
      return Response.json(await parseProfile(value.text, requestOptions), { headers })
    const catalog = published(await load())
    const c = value.constraints
    if (c.focus && !catalog.works.some((w) => w.id === c.focus)) return reject(400)
    const { items, ...meta } = await advise(catalog, c, requestOptions)
    // Emit only trusted IDs. Raw model tokens must never be rendered on the client.
    const events: Feed[] = [
      { type: "meta", ...meta },
      ...items.map((value) => ({ type: "item" as const, value })),
      { type: "end" },
    ]
    const bytes = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = events.shift()
        if (next) controller.enqueue(bytes.encode(JSON.stringify(next) + "\n"))
        else controller.close()
      },
    })
    return new Response(stream, {
      headers: { ...headers, "Content-Type": "application/x-ndjson; charset=utf-8" },
    })
  }
}
