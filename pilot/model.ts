import { setTimeout as delay } from "node:timers/promises"
import { dialogues, mismatch } from "../evals/dialogues"
import { localCatalog } from "../web/lib/catalog"
import { mergeInput } from "../web/lib/coach"
import {
  advise,
  aiEnabled,
  environmentOptions,
  parseProfile,
  type ModelOptions,
} from "../web/lib/provider"
import { published } from "../web/lib/model"
import { suggestions, validatedRank } from "../web/lib/selection"
import { candidateDirections } from "../web/lib/match"

// No customer data or stdin. Only committed synthetic prompts may reach a provider.
// AI explicitly disabled by default even when a key exists on the host.
async function replay() {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== "--live"))
    throw Error("仅支持默认离线模式或 --live")
  const live = args[0] === "--live"
  if (live && !aiEnabled()) throw Error("未配置可用的北京区模型，未发送请求。")
  const catalog = published(localCatalog)
  const usage: Parameters<NonNullable<ModelOptions["metrics"]>>[0][] = []
  const provider = live
    ? { ...environmentOptions(), metrics: (row: (typeof usage)[number]) => usage.push(row) }
    : undefined
  const rows = []
  const durations: number[] = []
  let next = 0
  async function timed<T>(work: () => Promise<T>) {
    if (Date.now() < next) await delay(next - Date.now())
    const started = Date.now()
    next = started + 5100
    try {
      return await work()
    } finally {
      durations.push(Date.now() - started)
    }
  }
  for (const { id, text, expected } of dialogues) {
    const before = usage.length
    const extracted = provider ? await timed(() => parseProfile(text, provider)) : undefined
    const actual = mergeInput({}, text, extracted?.profile)
    const parsed = extracted?.via === "ai" ? mismatch(extracted.profile, expected) : null
    // Simulate a user checking every field. Never rank with an incorrectly inferred constraint.
    const confirmed = { ...expected, interest: text }
    const eligible = candidateDirections(catalog, confirmed).slice(0, 12)
    const ranked =
      provider && eligible.length
        ? await timed(() => advise(catalog, confirmed, provider))
        : undefined
    const items = ranked?.items ?? suggestions(catalog, confirmed)
    const validated = validatedRank(items, eligible)
    const row = {
      id,
      profileVia: extracted?.via ?? "rules",
      modelDifferences: parsed,
      confirmationDifferences: mismatch(actual, expected),
      rankVia: eligible.length ? (ranked?.via ?? "rules") : "no-candidates",
      issues: [extracted?.issue, ranked?.issue].filter(Boolean),
      ids: validated.map((x) => x.id),
      usage: usage.slice(before),
    }
    rows.push(row)
    console.log(JSON.stringify(row))
    if (row.issues.includes("quota")) break
  }
  const durationsSorted = durations.slice().sort((a, b) => a - b)
  const total = {
    mode: live ? "live" : "offline",
    completed: rows.length,
    attempts: durations.length,
    usageRecords: usage.length,
    p95CallMs: durationsSorted[Math.ceil(durations.length * 0.95) - 1] ?? null,
    promptTokens: usage.reduce((s, x) => s + x.input, 0),
    outputTokens: usage.reduce((s, x) => s + x.output, 0),
    modelExact: live ? rows.filter((r) => r.modelDifferences?.length === 0).length : null,
    confirmedProfileExact: rows.filter((r) => !r.confirmationDifferences.length).length,
    fallbacks: rows.filter((r) => r.issues.length > 0).length,
    empty: rows.filter((r) => !r.ids.length).length,
  }
  console.log(JSON.stringify(total))
  if (
    total.completed !== dialogues.length ||
    total.confirmedProfileExact !== dialogues.length ||
    total.fallbacks ||
    (live && total.attempts !== total.usageRecords)
  )
    process.exitCode = 2
}
replay().catch((e) => {
  console.error(e instanceof Error ? e.message : "回放未完成")
  process.exitCode = 1
})
