"use client"
import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react"
import { serviceNames, recipient } from "@/lib/services"
import { usePortal } from "./portal"
import { Dialog, Cover } from "./common"
import { CoachForm } from "./coach-form"
import { Recommendations } from "./recommendations"
import {
  fields,
  sectors,
  directionsFor,
  constraintsSchema,
  type Constraints,
  type Sector,
} from "@/lib/model"
import { mergeInput, refusal, sensitive, concerns, summarize } from "@/lib/coach"
import { candidateDirections, conflicts, gapReport, soloConstraints } from "@/lib/match"
import {
  issues,
  suggestions,
  readFeed,
  validatedRank,
  type Ranking,
  type Mode,
  type Choice,
} from "@/lib/selection"

const preset = [
  "我学计算机，想做校园工具，只有 6 周",
  "视觉传达专业，喜欢文博，预算为零",
  "经管专业，想研究电商，无法访谈",
]
type Step = "start" | "edit" | "result"
function send(body: Record<string, unknown>, signal: AbortSignal) {
  return fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, consent: true, permitted: true }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(14500)]),
  })
}
export default function CoachPanel() {
  const { catalog, assistant, ask, onlineModel, shelf, notice, verify, revisionIssue, refresh } =
    usePortal()
  const work = catalog.works.find((w) => w.id === assistant?.focus)
  const sector =
    assistant?.industry && Object.hasOwn(sectors, assistant.industry)
      ? (assistant.industry as Sector)
      : work?.industry
  const [conditions, set] = useState<Constraints>({ focus: work?.id, industry: sector })
  const filters = assistant?.filters
  const [draft, editDraft] = useState<Constraints>(() =>
    filters?.plan
      ? {
          ...soloConstraints(filters.plan === "month"),
          field: filters.field,
          industry: filters.industry,
          level: filters.level,
        }
      : conditions,
  )
  const [assisted, markAssisted] = useState(false)
  const [step, move] = useState<Step>(filters?.plan ? "edit" : "start")
  const [text, input] = useState("")
  const [manual, hand] = useState(!!filters?.plan)
  const [fromGallery, markGallery] = useState(!!filters?.plan)
  const [confirmed, permit] = useState(false)
  const [consent, accept] = useState(false)
  const [source, record] = useState<Mode>({ via: "rules" })
  const [result, show] = useState<Ranking>()
  const [alert, warn] = useState("")
  const [pending, working] = useState<"parse" | "rank" | "check" | null>(null)
  const [policy, expand] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const name = onlineModel ? serviceNames[onlineModel] : ""
  const cloud = confirmed && consent && !!onlineModel
  const candidates = candidateDirections(catalog, conditions).slice(0, 12)
  const active = step === "edit" ? draft : conditions
  const focus = work?.id === active.focus ? work : undefined
  const close = () => ask(null)
  useEffect(
    () => () => {
      controller.current?.abort()
    },
    [],
  )
  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 })
    if (!pending && document.documentElement.dataset.input === "keyboard") {
      scroll.current?.querySelector<HTMLElement>("h3[tabindex]")?.focus({ preventScroll: true })
    }
  }, [step, pending])
  function begin() {
    controller.current?.abort()
    controller.current = new AbortController()
    return controller.current.signal
  }
  function start() {
    controller.current?.abort()
    input("")
    warn("")
    working(null)
    hand(false)
    show(undefined)
    record({ via: "rules" })
    permit(false)
    accept(false)
    expand(false)
    markAssisted(false)
    set({ focus: work?.id, industry: sector })
    move("start")
  }
  function edit(byHand: boolean, next = conditions) {
    if (byHand) {
      permit(false)
      accept(false)
    }
    markGallery(false)
    editDraft(next)
    hand(byHand)
    warn("")
    record({ via: "rules" })
    move("edit")
  }
  async function describe(e: FormEvent) {
    e.preventDefault()
    const message = text.trim()
    if (!message || pending) return
    if (sensitive(message)) {
      warn(concerns.sensitive)
      return
    }
    if (refusal(message)) {
      warn(concerns.refusal)
      return
    }
    const signal = begin()
    warn("")
    let inferred: Constraints = {}
    let how: Mode = { via: "rules" }
    if (cloud) {
      working("parse")
      try {
        const response = await send({ service: onlineModel, mode: "parse", text: message }, signal)
        if (!response.ok) throw Error()
        const payload = await response.json()
        if (payload.via === "ai") {
          inferred = constraintsSchema.parse(payload.profile)
          how = { via: "ai" }
        } else
          how = {
            via: "rules",
            issue: Object.hasOwn(issues, payload.issue) ? payload.issue : "unavailable",
          }
      } catch {
        how = { via: "rules", issue: "unavailable" }
      }
    }
    if (signal.aborted) return
    working(null)
    hand(false)
    input("")
    expand(false)
    editDraft(mergeInput(conditions, message, inferred))
    record(how)
    move("edit")
  }
  async function rank(c: Constraints) {
    if (pending) return
    const signal = begin()
    working("check")
    const upToDate = await verify()
    if (signal.aborted) return
    working(null)
    if (!upToDate) return
    const fallback = suggestions(catalog, c)
    const eligible = candidateDirections(catalog, c).slice(0, 12)
    set(c)
    warn("")
    input("")
    expand(false)
    if (step === "edit" && source.via === "ai") markAssisted(true)
    if (!cloud || manual || !eligible.length) {
      show({ via: "rules", items: fallback })
      move("result")
      return
    }
    working("rank")
    show(undefined)
    move("result")
    let ranking: Ranking
    try {
      let meta: Mode = { via: "rules" }
      const list: Choice[] = []
      const response = await send({ service: onlineModel, mode: "rank", constraints: c }, signal)
      for await (const event of readFeed(response)) {
        if (signal.aborted) return
        if (event.type === "meta") meta = { via: event.via, issue: event.issue }
        if (event.type === "item") {
          if (
            !eligible.some((d) => d.id === event.value.id) ||
            list.some((i) => i.id === event.value.id)
          )
            throw Error("引用已变化")
          list.push(event.value)
        }
      }
      ranking = { ...meta, items: validatedRank(list, eligible, c.focus) }
    } catch {
      ranking = { via: "rules", items: fallback, issue: "unavailable" }
    }
    if (!signal.aborted) await publish(ranking, signal)
  }
  async function publish(ranking: Ranking, signal: AbortSignal) {
    // Never enable actions on a partial list or a fallback from an obsolete catalogue.
    working("check")
    const current = await verify()
    if (signal.aborted) return
    if (current) show(ranking)
    working(null)
  }
  async function stop() {
    const signal = begin()
    permit(false)
    accept(false)
    expand(false)
    if (pending === "rank") {
      await publish({ via: "rules", items: suggestions(catalog, conditions) }, signal)
    } else working(null)
  }
  const checks = focus
    ? directionsFor(catalog, focus).map((d) => ({
        title: d.title,
        reasons: conflicts(catalog, d, conditions),
      }))
    : []
  const unavailable = checks.length > 0 && checks.every((option) => option.reasons.length > 0)
  const gap = result && !result.items.length ? gapReport(catalog, conditions) : undefined
  const trial = gap?.revision
  const agentLabel = cloud && !manual ? name + "辅助选题" : "本地条件匹配"
  const details = onlineModel ? "AI 使用设置" : "匹配说明"
  return (
    <Dialog title="AI 选题助手" onClose={close} wide styleName="panel coach">
      {revisionIssue ? (
        <div role="alert" className="save-warning">
          {revisionIssue}{" "}
          <button className="text-link" onClick={refresh}>
            刷新作品库
          </button>
        </div>
      ) : (
        <>
          <div className="coach-policy">
            <div>
              <span>{agentLabel}</span>
              <button
                className="text-link"
                disabled={!!pending}
                aria-expanded={policy}
                onClick={() => expand(!policy)}
              >
                {details}
                <ChevronDown size={14} />
              </button>
            </div>
            {policy && (
              <section>
                {onlineModel ? (
                  <>
                    <p>
                      开启后，选题描述、已确认条件和候选方向会提交给{recipient(onlineModel)}
                      。不会发送收藏、笔记或讨论单。请勿填写个人或未公开资料。随时取消勾选可停止后续发送，关闭面板即清除本次选择。
                    </p>
                    <label>
                      <input
                        type="checkbox"
                        checked={confirmed}
                        disabled={!!pending}
                        onChange={(e) => permit(e.target.checked)}
                      />
                      我已确认学校和导师允许这样使用 AI
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={consent}
                        disabled={!!pending}
                        onChange={(e) => accept(e.target.checked)}
                      />
                      我同意本次将以上选题信息交给{name}处理
                    </label>
                  </>
                ) : (
                  <p>
                    当前未连接外部模型。输入只在本页面解析，先确认条件，再从有公开来源的目录中筛选。知识与技能按关键词排序，请自行核实。
                  </p>
                )}
                <Link className="text-link" href="/guide#privacy" onClick={close}>
                  阅读隐私与 AI 说明
                </Link>
              </section>
            )}
          </div>
          <div className="panel-body coach-body" ref={scroll}>
            {focus && step !== "result" && (
              <div className="focus-work">
                <Cover work={focus} kind="small" />
                <div>
                  <small>从这件作品出发</small>
                  <strong>{focus.title}</strong>
                </div>
                <button
                  onClick={() => {
                    const update = step === "edit" ? editDraft : set
                    update({
                      ...active,
                      focus: undefined,
                      industry: active.industry === focus.industry ? undefined : active.industry,
                    })
                  }}
                  className="circle"
                  aria-label="移除参考作品"
                >
                  <X size={17} />
                </button>
              </div>
            )}
            {step === "start" && (
              <>
                <div className="coach-intro">
                  <Sparkles size={28} />
                  <h3>
                    {focus
                      ? "想保留作品的哪个部分？"
                      : conditions.industry
                        ? "想从" + sectors[conditions.industry] + "的哪里入手？"
                        : "你想做什么样的毕设？"}
                  </h3>
                  <p>
                    告诉我你的专业、可用时间和感兴趣的事。我会从 {catalog.works.length}{" "}
                    件公开作品中挑出最多三个可验证的方向。
                  </p>
                </div>
                <div className="examples">
                  <p>可以从这些想法开始</p>
                  {(conditions.industry
                    ? [
                        fields.software +
                          "专业，想做" +
                          sectors[conditions.industry] +
                          "工具，有八周",
                        "我学设计，想用原型验证，预算为零",
                        "我是经管专业，想围绕" + sectors[conditions.industry] + "做问卷",
                      ]
                    : preset
                  ).map((p) => (
                    <button
                      key={p}
                      disabled={!!pending}
                      onClick={() => {
                        warn("")
                        input(p)
                        textarea.current?.focus()
                      }}
                    >
                      {p}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
                <Link
                  className="text-link coach-plan-entry"
                  onClick={close}
                  href={focus ? "/desk?tab=plan&work=" + focus.id : "/desk?tab=plan"}
                >
                  从兴趣到第一步，定制我的方案
                  <ArrowRight size={16} />
                </Link>
                <div className="coach-shortcuts">
                  <button className="manual" onClick={() => edit(true)} disabled={!!pending}>
                    <SlidersHorizontal size={16} />
                    手动选条件
                  </button>
                  <button
                    className="manual"
                    disabled={!!pending}
                    onClick={() =>
                      edit(true, { ...conditions, field: focus?.field, ...soloConstraints(true) })
                    }
                  >
                    单人零预算，试算四周
                    <ArrowRight size={16} />
                  </button>
                </div>
                {onlineModel && !cloud && (
                  <button
                    className="text-link activate"
                    disabled={!!pending}
                    onClick={() => expand(true)}
                  >
                    查看并启用{name}辅助
                  </button>
                )}
              </>
            )}
            {step === "edit" && (
              <>
                {fromGallery && manual && !result && (
                  <p className="tip generation">
                    已带入作品展的资源条件与所选专业、行业。难度作为上限。关键词和来源、材料类型仅用于浏览。
                  </p>
                )}
                {source.via === "ai" && (
                  <p className="tip generation">AI 已整理条件，提交前请检查。</p>
                )}
                {source.issue && <p className="tip generation">{issues[source.issue]}</p>}
                <CoachForm
                  value={draft}
                  busy={pending === "check"}
                  onChange={editDraft}
                  manual={manual}
                  cloud={cloud}
                  onConfirm={rank}
                  back={() => {
                    markGallery(false)
                    move(result ? "result" : "start")
                    hand(false)
                    record({ via: "rules" })
                  }}
                />
              </>
            )}
            {step === "result" && (
              <>
                <div className="constraints-title">
                  <p>{summarize(conditions)}</p>
                  <button className="text-link" onClick={() => edit(manual)} disabled={!!pending}>
                    修改条件
                  </button>
                </div>
                {focus && unavailable && !!result?.items.length && (
                  <p className="tip generation">
                    已排除《{focus.title}》的以下方向。
                    {checks
                      .map(({ title, reasons }) => "“" + title + "”" + reasons.join("，") + "。")
                      .join("")}
                  </p>
                )}
                {result && (
                  <>
                    <h3 tabIndex={-1}>
                      {!result.items.length
                        ? "暂时没有合适方向"
                        : result.items.length === 1
                          ? "找到 1 个匹配方向"
                          : result.items.length + " 个方向可对比"}
                    </h3>
                    <p className="result-note">
                      {!result.items.length
                        ? "已保留所有确认条件"
                        : result.via === "ai"
                          ? "AI 辅助排序 · 请核对原作与估算条件"
                          : candidates.length > 3
                            ? "按本地条件显示最相关的三项"
                            : "基于已确认条件筛选"}
                    </p>
                    {result.issue && (
                      <div className="tip generation">
                        {issues[result.issue]}
                        {cloud && (
                          <button className="text-link" onClick={() => rank(conditions)}>
                            重新请求
                          </button>
                        )}
                      </div>
                    )}
                    {!result.items.length ? (
                      <div className="no-match">
                        <p>{gap?.message}</p>
                        {trial && <small>试算只会预填条件，确认后才会重新匹配。</small>}
                        <div className="actions">
                          {trial && (
                            <button
                              type="button"
                              className="btn primary"
                              onClick={() =>
                                edit(manual, { ...conditions, [trial.key]: trial.value })
                              }
                            >
                              按 {trial.value} {trial.key === "weeks" ? "周" : "元"}试算
                              <ArrowRight size={16} />
                            </button>
                          )}
                          <button className="btn secondary" onClick={() => edit(manual)}>
                            调整条件
                          </button>
                        </div>
                      </div>
                    ) : (
                      <Recommendations
                        conditions={conditions}
                        items={result.items}
                        assisted={result.via === "ai" || assisted}
                      />
                    )}
                  </>
                )}
                {!pending && (
                  <div className="again">
                    <button className="text-link" onClick={start}>
                      <RotateCcw size={15} />
                      重新开始
                    </button>
                    <Link className="text-link" href="/desk?tab=compare" onClick={close}>
                      方向对比（{shelf.compared.length}）<ArrowRight size={16} />
                    </Link>
                  </div>
                )}
              </>
            )}
            {pending === "check" && step === "result" && (
              <div className="coach-wait" role="status">
                正在核对作品来源…
              </div>
            )}
            {!!pending && pending !== "check" && (
              <div className="coach-wait" role="status">
                <span>{pending === "parse" ? "正在梳理选题条件…" : "正在核对推荐方向…"}</span>
                <button className="text-link" onClick={stop}>
                  改用本地匹配
                </button>
              </div>
            )}
          </div>
          {notice && (
            <div role="status" className="panel-notice">
              {notice}
            </div>
          )}
          {step !== "edit" && (
            <form className="composer" onSubmit={describe}>
              {alert && (
                <p className="form-error" role="alert">
                  {alert}
                </p>
              )}
              <div>
                <textarea
                  name="prompt"
                  aria-label="描述你的选题条件"
                  value={text}
                  ref={textarea}
                  onChange={(e) => {
                    input(e.target.value)
                    warn("")
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && !e.shiftKey) {
                      e.preventDefault()
                      e.currentTarget.form?.requestSubmit()
                    }
                  }}
                  disabled={!!pending}
                  rows={2}
                  maxLength={180}
                  placeholder={
                    step === "start"
                      ? "比如，我学设计，想在 6 周内做出原型…"
                      : "还有什么条件？比如，改成 5 周…"
                  }
                />
                <button
                  className="circle"
                  aria-label="发送条件"
                  disabled={!text.trim() || !!pending}
                >
                  <ArrowUp size={21} />
                </button>
              </div>
              <small>
                {cloud
                  ? "发送给" + name + "处理，请勿输入隐私信息。"
                  : "只在本页处理，关闭面板后清除对话。"}
              </small>
            </form>
          )}
        </>
      )}
    </Dialog>
  )
}
