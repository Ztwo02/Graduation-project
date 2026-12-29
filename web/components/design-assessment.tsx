"use client"
import { useLayoutEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { Check, ArrowRight, ChevronRight, RotateCcw, Sparkles, Undo2 } from "lucide-react"
import { blueprintSchema, type Blueprint } from "@/lib/blueprint"
import type { ComputingRoute } from "@/lib/computing"
import { reviewBlueprint, type Finding, type ModelFinding } from "@/lib/design-feedback"
import { emptyRecord, patchDesign, type ReviewPatch, type AcceptedEdit } from "@/lib/design-changes"
import { serviceNames } from "@/lib/services"
import { usePortal } from "./portal"
import {
  EditHistory,
  FindingItem,
  canUndo,
  type ReviewControls,
  type Jump,
} from "./assessment-edit"
import { ConsentForm, type RequestScope, type ReviewResult } from "./assessment-consent"
const Opinions = dynamic(() => import("./assessment-opinions"), {
  loading: () => <p role="status">正在展示核对后的建议…</p>,
})
type View = "local" | "ai" | "history"
type Round = ReviewResult & { used: string[]; skipped: string[]; snapshot: string }
const stamp = (b: Blueprint) => JSON.stringify(blueprintSchema.parse(b))
const labels = { local: "本机检查", ai: "AI 评审", history: "修改记录" }
type Summary = { cleared: string[]; added: string[]; remain: number }
type Checklist = Pick<Finding, "id" | "problem">[]
const checklist = (items: Finding[]): Checklist => items.map(({ id, problem }) => ({ id, problem }))
function compare(previous: Checklist, next: Finding[]): Summary {
  const seen = new Set(previous.map((f) => f.id))
  const now = new Set(next.map((f) => f.id))
  const added = next.filter((f) => !seen.has(f.id)).map((f) => f.problem)
  return {
    cleared: previous.filter((f) => !now.has(f.id)).map((f) => f.problem),
    added,
    remain: next.length - added.length,
  }
}

export default function Assessment({
  b,
  route,
  paused,
  go,
  previous,
  savePrevious,
}: {
  b: Blueprint
  route?: ComputingRoute
  paused: boolean
  go: Jump
  previous?: Checklist
  savePrevious: (items: Checklist) => void
}) {
  const { shelf, change, onlineModel, verify } = usePortal()
  const record = shelf.designReviews[b.key] ?? emptyRecord()
  const findings = useMemo(() => reviewBlueprint(b, route), [b, route])
  const snapshot = useMemo(() => stamp(b), [b])
  const [view, setView] = useState<View>("local")
  const [expanded, expand] = useState<string>()
  const [hidden, hide] = useState<string[]>([])
  const [round, setRound] = useState<Round>()
  const [repeat, again] = useState<RequestScope>()
  // The quick undo belongs to one acceptance notice. Any new notice
  // retires that shortcut, even when the preceding edit is still undoable.
  const [{ message, last }, announce] = useState<{ message: string; last?: AcceptedEdit }>({
    message: "",
  })
  function notify(message: string, last?: AcceptedEdit) {
    announce({ message, last })
  }
  const [pending, wait] = useState(false)
  const [comparison, summarize] = useState<Summary>()
  useLayoutEffect(() => {
    if (!previous) savePrevious(checklist(findings))
  }, [previous, savePrevious, findings])
  const [revision, bump] = useState(0)
  const area = useRef<HTMLDivElement>(null)
  const latest = useRef(snapshot)
  const visible = findings.filter((f) => !hidden.includes(f.id))
  const current =
    round && round.snapshot === snapshot && round.service === onlineModel && !paused
      ? round
      : undefined
  const available =
    current?.items.filter((i) => !current.used.includes(i.id) && !current.skipped.includes(i.id)) ??
    []
  const undoable = last && record.changes.some((e) => e.id === last.id) && canUndo(b, last)
  const both = !!(b.reading || b.origin)
  const shown = view === "ai" ? available : visible
  const active = expanded ?? shown[0]?.id ?? ""
  const approval = useRef(false)
  const scroll = () => bump((v) => v + 1)
  useLayoutEffect(() => {
    if (!revision) return
    const node = area.current
    node?.focus({ preventScroll: true })
    node?.closest(".cs-edit-body")?.scrollIntoView({ block: "start", behavior: "instant" })
  }, [revision])
  useLayoutEffect(() => {
    if (latest.current === snapshot) return
    latest.current = snapshot
    expand(undefined)
    hide([])
    summarize(undefined)
    setRound(undefined)
    again(undefined)
    notify("这份方案已在别处修改。本机检查已更新，请重新核对后再操作。")
  }, [snapshot])
  useLayoutEffect(() => {
    if (round && (paused || onlineModel !== round.service)) {
      setRound(undefined)
      again(undefined)
      notify("服务或参考作品已变，请重新核对。")
    }
  }, [paused, onlineModel, round])
  function switchTo(next: View, focusTop = false) {
    if (pending) return
    if (next === view) return
    setView(next)
    if (focusTop) scroll()
    expand(undefined)
    notify("")
    summarize(undefined)
  }
  function rerun() {
    const now = reviewBlueprint(b, route)
    summarize(compare(previous ?? findings, now))
    savePrevious(checklist(now))
    hide([])
    expand(undefined)
    notify("")
    setView("local")
    scroll()
  }
  function respond(reply: ReviewResult) {
    change({ type: "designConsulted", key: b.key, service: reply.service })
    setRound({ ...reply, snapshot, used: [], skipped: [] })
    again(undefined)
    expand(undefined)
    notify("")
    scroll()
  }
  function restart(keep: boolean) {
    again(keep ? current?.scope : undefined)
    setRound(undefined)
    expand(undefined)
    notify("")
    scroll()
  }
  function changed(next: Blueprint, id: string | undefined) {
    const after = stamp(next)
    latest.current = after
    if (current && id) {
      setRound({ ...current, snapshot: after, used: [...current.used, id] })
    } else {
      // A local patch can add a case or defer an entire feature. Do not
      // carry an earlier consent or opinion across that structural change.
      setRound(undefined)
      again(undefined)
    }
    // Every saved action is local. Rechecking must never issue an AI call.
    summarize(undefined)
    expand(undefined)
    scroll()
  }
  async function accept(f: Finding, p: ReviewPatch) {
    if (approval.current) return
    const ai = "service" in f ? (f as ModelFinding) : undefined
    if (ai && (!current || !available.includes(ai))) return
    const patch =
      p.kind === "example" ? { ...p, value: { ...p.value, id: crypto.randomUUID() } } : p
    const next = patchDesign(b, patch)
    if (!next) {
      notify("原字段已变化，未改写。请先复查。")
      scroll()
      return
    }
    if (both && !paused) {
      approval.current = true
      wait(true)
      const ready = await verify()
      approval.current = false
      if (!area.current) return
      wait(false)
      if (!ready || latest.current !== snapshot) {
        notify("内容或参考作品已变化，请先复查。")
        scroll()
        return
      }
    }
    const edit = { id: crypto.randomUUID(), source: ai?.service ?? ("local" as const), patch }
    change({ type: "acceptReview", key: b.key, edit })
    notify(
      "已更新“" + f.label + "”。" + (patch.kind === "example" ? "新增的是测试计划。" : ""),
      edit,
    )
    changed(next, ai?.id)
  }
  function undo(edit: AcceptedEdit) {
    const next = patchDesign(b, edit.patch, true)
    if (!next) {
      notify("当前内容已变，没有覆盖新文字。")
      scroll()
      return
    }
    change({ type: "undoReview", key: b.key, id: edit.id })
    notify("已撤回本次修改，其他字段保留。")
    // An undo can change row numbers. Discard the old field bindings.
    setRound(undefined)
    again(undefined)
    hide([])
    summarize(undefined)
    expand(undefined)
    latest.current = stamp(next)
    scroll()
  }
  const controls: ReviewControls = {
    b,
    go,
    active,
    toggle: (id) => expand(id === active ? "" : id),
    accept,
    skip: (id) => {
      if (view === "ai" && current) setRound({ ...current, skipped: [...current.skipped, id] })
      else if (view === "local") hide([...hidden, id])
      expand(undefined)
      notify("本次暂不处理，原文已保留。")
      scroll()
    },
  }
  const skipped =
    view === "local" ? findings.length - visible.length : (current?.skipped.length ?? 0)

  return (
    <div ref={area} className="assessment" role="region" tabIndex={-1} aria-label="技术方案评审">
      <div className="assessment-tabs" role="group" aria-label="评审视图">
        {(["local", "ai", "history"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === view}
            disabled={pending}
            onClick={() => switchTo(key)}
          >
            {key === "ai" && <Sparkles size={15} aria-hidden="true" />}
            {labels[key]}
            {key === "local" ? (
              <span>{findings.length}</span>
            ) : key === "history" && record.changes.length > 0 ? (
              <span>{record.changes.length}</span>
            ) : null}
          </button>
        ))}
      </div>
      <div role="status" className="assessment-status">
        {message || pending ? (
          <div className="assessment-callout">
            <span>{pending ? "正在核对参考作品…" : message}</span>
            {!pending && (
              <div className="cs-actions">
                {last && undoable && (
                  <button className="line-link" onClick={() => undo(last)}>
                    <Undo2 size={16} />
                    撤回
                  </button>
                )}
                {view !== "local" && (
                  <button className="line-link" disabled={pending} onClick={rerun}>
                    本机复查
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
      {view === "history" ? (
        <EditHistory
          b={b}
          record={record}
          undo={undo}
          forget={(ids) => {
            change({ type: "forgetEdits", key: b.key, ids })
            savePrevious(checklist(findings))
            notify("已清除所选记录，技术方案仍保留。")
            scroll()
          }}
        />
      ) : null}
      {view === "local" && (
        <>
          <div className="assessment-between assessment-intro">
            <p>先核对影响实现的地方。只检查设计文字，未运行程序。</p>
            <button className="line-link" disabled={pending} onClick={rerun}>
              <RotateCcw size={15} />
              本机复查
            </button>
          </div>
          {comparison && (
            <div className="assessment-callout" role="status">
              <strong>与上次检查相比</strong>
              <p>
                {comparison.cleared.length} 项不再提示，仍有 {comparison.remain} 项，新增{" "}
                {comparison.added.length} 项。
              </p>
              {comparison.cleared.map((title, i) => (
                <p key={i} className="assessment-cleared">
                  <Check size={16} />
                  {title}
                </p>
              ))}
              {comparison.added.map((title, i) => (
                <p key={i}>新增 · {title}</p>
              ))}
              <p>仅反映本机规则的变化。请按验证办法实际测试。</p>
            </div>
          )}
          {!findings.length ? (
            <p className="cs-notice">
              当前本机规则没有发现新的问题。建议挑一组边界输入，手算后再运行程序，保留真实输出。
            </p>
          ) : (
            <div className="assessment-items" key={snapshot} inert={pending}>
              {visible.map((item) => (
                <FindingItem key={item.id} item={item} controls={controls} />
              ))}
            </div>
          )}
          <div className="assessment-offer">
            <span>
              {onlineModel
                ? "可让" + serviceNames[onlineModel] + "复核你选定的字段。"
                : "当前未连接 AI，仍可检查并修改方案。"}
            </span>
            <button className="text-link" onClick={() => switchTo("ai", true)}>
              {onlineModel ? "选择 AI 评审范围" : "预览 AI 评审范围"}
              <ArrowRight size={16} />
            </button>
          </div>
        </>
      )}
      {view === "ai" &&
        (current ? (
          <div>
            <div className="assessment-between assessment-intro">
              <p>
                {serviceNames[current.service]} · {current.scope.focus} · 已核对{" "}
                {current.scope.labels.length} 个字段
              </p>
              <button className="line-link" disabled={pending} onClick={() => restart(true)}>
                <RotateCcw size={15} />
                重新评审
              </button>
            </div>
            <p className="cs-hint assessment-scope">
              重新评审会带回所选字段，发送前需再次同意。离开评审页会清除未采纳的回复。
            </p>
            {available.length ? (
              <div inert={pending}>
                <Opinions items={available} controls={controls} />
              </div>
            ) : (
              <p className="cs-notice">
                {current.items.length ? "这轮没有待处理的 AI 意见。" : "模型未对所选文字提出修改。"}
                仍需自行实现和测试。
              </p>
            )}
            <button className="line-link" disabled={pending} onClick={() => restart(false)}>
              清除本轮建议与选择
            </button>
          </div>
        ) : (
          <ConsentForm
            key={snapshot + String(onlineModel) + paused}
            b={b}
            paused={paused}
            previous={repeat}
            respond={respond}
            cancel={() => switchTo("local", true)}
          />
        ))}
      {(view === "local" || (view === "ai" && current)) && skipped > 0 && (
        <button
          className="text-link"
          onClick={() => {
            if (view === "local") hide([])
            else if (current) setRound({ ...current, skipped: [] })
            expand(undefined)
            notify("")
            scroll()
          }}
        >
          重新显示暂不处理的 {skipped} 项
        </button>
      )}
    </div>
  )
}
