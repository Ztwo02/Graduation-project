"use client"
import { useLayoutEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, ChevronDown, Send } from "lucide-react"
import {
  assessmentAnswerSchema,
  assessmentRequest,
  assessmentTurnSchema,
  byteCount,
  maxFields,
  requestLimit,
  reviewFocus,
  unsafeExcerpt,
  verifiedOpinions,
  type AssessmentTurn,
} from "@/lib/design-contract"
import {
  excerpts,
  reviewChapters,
  selectTurn,
  type Excerpt,
  type ReviewChapter,
} from "@/lib/design-excerpts"
import { modelFindings, type ModelFinding } from "@/lib/design-feedback"
import { serviceNames, recipient, type Service } from "@/lib/services"
import { usePortal } from "./portal"
import type { Blueprint } from "@/lib/blueprint"

type Focus = AssessmentTurn["focus"]
export type RequestScope = { labels: string[]; focus: Focus }
export type ReviewResult = { items: ModelFinding[]; service: Service; scope: RequestScope }
const warnings = {
  disabled: "当前模型未启用，请刷新页面核对。",
  quota: "本轮模型额度已用完。",
  invalid: "回复中的原文、字段或建议未通过核对，已丢弃。",
  limited: "请求较密，稍后可以重新核对再试。",
  unavailable: "评审服务暂时不可用。",
}
function Chapter({
  part,
  rows,
  selected,
  toggle,
}: {
  part: ReviewChapter
  rows: Excerpt[]
  selected: ReadonlySet<string>
  toggle: (labels: string[], on: boolean) => void
}) {
  const [open, show] = useState(false)
  const all = useRef<HTMLInputElement>(null)
  const n = rows.filter((row) => selected.has(row.label)).length
  useLayoutEffect(() => {
    if (all.current) all.current.indeterminate = n > 0 && n < rows.length
  }, [n, rows.length])
  if (!rows.length) return null
  const name = reviewChapters[part]
  return (
    <div className="assessment-chapter">
      <div>
        <label>
          <input
            ref={all}
            type="checkbox"
            checked={n === rows.length}
            aria-label={"选择整节" + name}
            onChange={(e) =>
              toggle(
                rows.map((r) => r.label),
                e.target.checked,
              )
            }
          />
          <strong>{name}</strong>
        </label>
        <span className="assessment-count">
          {n} / {rows.length}
        </span>
        <button className="line-link" aria-expanded={open} onClick={() => show(!open)}>
          逐项选择<span className="sr-only">{name}</span>
          <ChevronDown size={16} />
        </button>
      </div>
      {open && (
        <fieldset className="assessment-choices">
          <legend className="sr-only">{name}的可选字段</legend>
          {rows.map((r) => (
            <label key={r.label}>
              <input
                type="checkbox"
                aria-label={r.label}
                checked={selected.has(r.label)}
                onChange={(e) => toggle([r.label], e.target.checked)}
              />
              <span>
                <strong>{r.label}</strong>
                {!r.target && <small>仅供理解</small>}
                <span>{r.value || "未填写"}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  )
}

function formIssue(turn: AssessmentTurn, size: number) {
  const selected = Object.entries(turn.fields)
  if (selected.length === 0) return "先选择一节，也可以只选其中几个字段。"
  if (selected.length > maxFields || size > requestLimit)
    return "所选内容过长。请减少字段或分次评审，不会自动截断。"
  const unsafe = selected.find(([, v]) => unsafeExcerpt(v))
  if (unsafe)
    return (
      "请取消选择或修改“" + unsafe[0] + "”。可能含联系方式、链接、密钥、异常字符或不合适的请求。"
    )
  if (!assessmentTurnSchema.safeParse(turn).success)
    return "至少选择一项能修改的文字，并提供一些非空内容。"
  return ""
}

export function ConsentForm({
  b,
  paused,
  previous,
  respond,
  cancel,
}: {
  b: Blueprint
  paused: boolean
  previous?: RequestScope
  respond: (reply: ReviewResult) => void
  cancel: () => void
}) {
  const { onlineModel: service, verify } = usePortal()
  const [selected, select] = useState(() => new Set(previous?.labels))
  const [focus, choose] = useState<Focus>(previous?.focus ?? "综合检查")
  const [ready, preview] = useState(false)
  const [policy, permit] = useState(false)
  const [consent, agree] = useState(false)
  const [busy, wait] = useState(false)
  const [notice, warn] = useState("")
  const controller = useRef<AbortController | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLParagraphElement>(null)
  const switching = useRef(false)
  const rows = excerpts(b)
  const turn = selectTurn(rows, selected, focus)
  const body = assessmentRequest(turn, service ?? "openai")
  const size = byteCount(body)
  const issue = formIssue(turn, size)
  const linked = !!(b.reading || b.origin)
  useLayoutEffect(
    () => () => {
      controller.current?.abort()
      controller.current = null
    },
    [],
  )
  useLayoutEffect(() => {
    if (!switching.current) return
    switching.current = false
    const target = heading.current
    target?.focus({ preventScroll: true })
    target?.closest(".cs-edit-body")?.scrollIntoView({ block: "start", behavior: "instant" })
  }, [ready])
  useLayoutEffect(() => {
    if (notice && !busy) feedback.current?.focus()
  }, [notice, busy])
  function reset() {
    permit(false)
    agree(false)
    warn("")
  }
  function step(next: boolean) {
    switching.current = true
    reset()
    preview(next)
  }
  function toggle(labels: string[], on: boolean) {
    const next = new Set(selected)
    for (const label of labels)
      if (on) next.add(label)
      else next.delete(label)
    select(next)
    reset()
  }
  function stop() {
    controller.current?.abort()
    controller.current = null
    wait(false)
    reset()
    warn("已停止等待。已发出的材料无法收回，迟到的回复不会写入。")
  }
  async function send() {
    if (!service || !ready || !consent || !policy || paused || busy || controller.current || issue)
      return
    const request = new AbortController()
    controller.current = request
    const active = () => controller.current === request && !request.signal.aborted
    wait(true)
    warn("")
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18000)])
    try {
      if (linked && !(await verify())) {
        if (active()) warn("参考作品暂时无法核对，未发送。")
        return
      }
      if (!active()) return
      signal.throwIfAborted()
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body,
        referrerPolicy: "no-referrer",
        cache: "no-store",
        redirect: "error",
      })
      if (!active()) return
      if (!res.ok) {
        warn(
          res.status === 403
            ? "服务或授权发生变化，请刷新页面后重新核对。"
            : res.status === 400 || res.status === 413
              ? "请检查所选字段和长度，再核对一次。"
              : "这次评审没有完成。可继续使用本机检查。",
        )
        return
      }
      const result = assessmentAnswerSchema.safeParse(await res.json())
      if (!active()) return
      if (!result.success) {
        warn(warnings.invalid)
        return
      }
      if (result.data.via === "rules") {
        warn(warnings[result.data.issue] + " 仍可使用本机检查。")
        return
      }
      const notes = verifiedOpinions({ notes: result.data.notes }, turn)
      if (linked && !(await verify())) {
        if (active()) warn("参考作品已变化，本次建议已丢弃。")
        return
      }
      if (!active()) return
      signal.throwIfAborted()
      const items = modelFindings(
        notes,
        rows.filter((row) => selected.has(row.label)),
        service,
      )
      respond({ service, items, scope: { focus, labels: [...selected] } })
    } catch (e) {
      if (active())
        warn(
          signal.aborted
            ? "等待超时。没有自动重试。"
            : e instanceof SyntaxError
              ? warnings.invalid
              : "未收到有效建议，仍可以继续使用本机检查。",
        )
    } finally {
      if (active()) {
        controller.current = null
        wait(false)
        permit(false)
        agree(false)
      }
    }
  }
  return (
    <div className="assessment-consent">
      <h4 ref={heading} tabIndex={-1}>
        {ready ? (service ? "核对本次发送内容" : "核对所选内容") : "选择要评审的内容"}
      </h4>
      {!service ? (
        <p className="assessment-callout">
          当前未连接 AI。可先在本机预览发送范围，预览不会发出请求。
          <a href="/guide#assessment" target="_blank" rel="noopener noreferrer">
            了解如何开启
          </a>
        </p>
      ) : paused ? (
        <p className="cs-error">参考作品暂时无法核对，已暂停 AI 评审。仍可使用本机检查。</p>
      ) : (
        <p className="cs-sub">本次接收方为{recipient(service)}。只发送评审重点和你勾选的字段。</p>
      )}
      {!ready ? (
        <>
          <label className="assessment-focus">
            <span>评审重点</span>
            <select
              value={focus}
              onChange={(e) => {
                reset()
                choose(e.target.value as Focus)
              }}
            >
              {reviewFocus.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <p className="cs-hint">
            整节勾选，或展开逐项选。已完成的任务、AI 使用说明、导师问题和私人记录不在选项中。
          </p>
          <div className="assessment-parts">
            {(Object.keys(reviewChapters) as ReviewChapter[]).map((part) => (
              <Chapter
                key={part}
                part={part}
                rows={rows.filter((r) => r.part === part)}
                selected={selected}
                toggle={toggle}
              />
            ))}
          </div>
          <div className="assessment-between">
            <p className="assessment-meta" role="status">
              已选 {selected.size} 个字段
              {selected.size > 0 ? " · 请求约 " + size + " / " + requestLimit + " 字节" : ""}
            </p>
            {selected.size > 0 && (
              <button
                className="line-link"
                onClick={() => {
                  reset()
                  select(new Set())
                }}
              >
                清空选择
              </button>
            )}
          </div>
          {issue && (
            <p
              className={selected.size ? "cs-error" : "cs-hint"}
              role={selected.size ? "alert" : undefined}
            >
              {issue}
            </p>
          )}
          <div className="cs-actions">
            <button className="btn primary" disabled={!!issue} onClick={() => step(true)}>
              核对所选内容
              <ArrowRight size={16} />
            </button>
            <button className="line-link" onClick={cancel}>
              返回本机检查
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="assessment-meta">
            评审重点 · {focus}　共 {Object.keys(turn.fields).length} 个字段
          </p>
          <dl className="assessment-preview">
            {Object.entries(turn.fields).map(([key, text]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{text || "未填写（空字符串）"}</dd>
              </div>
            ))}
          </dl>
          <details className="assessment-raw">
            <summary>查看模型将收到的原始数据</summary>
            <pre>{JSON.stringify(turn, null, 2)}</pre>
          </details>
          <p className="cs-hint">
            请移除身份信息、密钥和未经许可的材料。未勾选的字段、历史修改、参考链接、试做和导师反馈不会附带发送。
          </p>
          {service && !paused && (
            <fieldset disabled={busy} className="assessment-permit">
              <legend className="sr-only">本次评审许可</legend>
              <label>
                <input
                  type="checkbox"
                  checked={policy}
                  onChange={(e) => permit(e.target.checked)}
                />
                学校和导师允许我使用 AI 评审方案
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                我同意仅本次将上述内容发给{serviceNames[service]}
              </label>
            </fieldset>
          )}
          {service && (
            <p className="cs-hint">
              发送可能产生费用。未采纳的建议仅在当前评审页展示，收到回复后本机保留提供方标记。
              <a href="/guide#privacy" target="_blank" rel="noopener noreferrer">
                隐私与 AI
              </a>
            </p>
          )}
          <p role="status" className="assessment-message" ref={feedback} tabIndex={-1}>
            {busy ? "正在等待评审。此时离开将停止接收回复。" : notice}
          </p>
          <div className="cs-actions">
            {!busy ? (
              <>
                {service && !paused && (
                  <button
                    className="btn primary"
                    disabled={!policy || !consent || !!issue}
                    onClick={send}
                  >
                    <Send size={16} />
                    确认发送一次
                  </button>
                )}
                <button className="line-link" onClick={() => step(false)}>
                  <ArrowLeft size={15} />
                  返回调整范围
                </button>
                <button className="line-link" onClick={cancel}>
                  返回本机检查
                </button>
              </>
            ) : (
              <button className="btn secondary" onClick={stop}>
                停止等待
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
