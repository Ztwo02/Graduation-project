"use client"

import { useEffect, useRef, useState } from "react"
import { Sparkles, ArrowRight } from "lucide-react"
import { usePortal } from "./portal"
import { Advice } from "./plan-choice"
import { recipient, serviceNames, type Service } from "@/lib/services"
import { outcomes, type Outcome } from "@/lib/notebook"
import {
  reviewQuestion,
  validateReview,
  answerSchema,
  type Counsel,
  type ReviewTurn,
} from "@/lib/mentoring"
import type { Direction } from "@/lib/model"
import { issues } from "@/lib/selection"

interface Props {
  direction: Direction
  focus: 0 | 1
  projectKey: string
  outcome: Outcome
}

export function ReviewCoach(props: Props) {
  const { onlineModel } = usePortal()
  if (!onlineModel)
    return <p className="plan-help review-local">以上是本地复查提示。当前未连接 AI。</p>
  return <Consult key={onlineModel} {...props} service={onlineModel} />
}

function Consult({ direction, focus, outcome, projectKey, service }: Props & { service: Service }) {
  const { verify, change } = usePortal()
  const [opened, expand] = useState(false)
  const [question, ask] = useState("")
  const [school, permit] = useState(false)
  const [consent, agree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [warning, warn] = useState("")
  const [advice, respond] = useState<Counsel>()
  const request = useRef<AbortController | null>(null)
  const launch = useRef<HTMLButtonElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const choice = direction.studio!.choices[focus]
  const serviceName = serviceNames[service]
  const checked = reviewQuestion.safeParse(question)

  useEffect(() => () => request.current?.abort(), [])
  function reset() {
    request.current?.abort()
    request.current = null
    setBusy(false)
    permit(false)
    agree(false)
    warn("")
    respond(undefined)
  }
  function close() {
    reset()
    ask("")
    expand(false)
    requestAnimationFrame(() => launch.current?.focus({ preventScroll: true }))
  }
  async function send() {
    if (!checked.success || !school || !consent || busy || request.current) return
    const controller = new AbortController()
    const signal = controller.signal
    request.current = controller
    setBusy(true)
    warn("")
    const turn: ReviewTurn = { id: direction.id, focus, outcome, question: checked.data }
    try {
      if (!(await verify()) || signal.aborted) return
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        referrerPolicy: "no-referrer",
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(15500)]),
        body: JSON.stringify({ mode: "review", turn, service, permitted: true, consent: true }),
      })
      if (!res.ok) throw Error()
      const reply = answerSchema.parse(await res.json())
      if (signal.aborted || !(await verify()) || signal.aborted) return
      if (reply.via === "rules") {
        warn(
          issues[reply.issue ?? "unavailable"].replace(
            "已改用本地匹配。",
            "仍可按上方本地提示复查。",
          ),
        )
        return
      }
      const result = validateReview(reply.counsel, turn)
      change({ type: "assisted", id: direction.id, project: projectKey, service })
      respond(result)
      ask("")
    } catch {
      if (!signal.aborted) warn("本次追问未能完成。仍可用上方的本地提示，或重新核对后再试。")
    } finally {
      if (!signal.aborted) {
        request.current = null
        setBusy(false)
        permit(false)
        agree(false)
        requestAnimationFrame(() => area.current?.focus())
      }
    }
  }
  if (!opened)
    return (
      <button
        type="button"
        className="text-link review-trigger"
        ref={launch}
        onClick={() => {
          expand(true)
          requestAnimationFrame(() => document.getElementById("review-question")?.focus())
        }}
      >
        <Sparkles size={16} />请 AI 帮我复查
      </button>
    )
  return (
    <div className="review-coach" ref={area} tabIndex={-1} role="region" aria-label="AI 复盘">
      {advice ? (
        <>
          <Advice advice={advice} />
          <p className="plan-help">
            模型没有看到你的试做记录。请用自己的材料核对，判断和记录由你填写。
          </p>
          <button type="button" className="text-link" onClick={close}>
            收起建议
          </button>
        </>
      ) : (
        <>
          <fieldset disabled={busy} className="review-consult">
            <legend>给 {serviceName} 的一次追问</legend>
            <label className="plan-field">
              <span>另写一句疑问（可选，最多 72 字）</span>
              <textarea
                rows={2}
                id="review-question"
                maxLength={72}
                aria-invalid={!checked.success}
                placeholder="例如，怎样判断差异是我改变的条件引起的？"
                value={question}
                onChange={(e) => {
                  ask(e.target.value)
                  agree(false)
                  warn("")
                }}
              />
            </label>
            {!checked.success ? (
              <p role="alert" className="form-error">
                只写一句关于复查方法的问题。请去掉换行、链接、个人信息、密钥或代写请求。
              </p>
            ) : null}
            <section className="plan-consent">
              <strong>发送前核对</strong>
              <p>
                本次发给{recipient(service)}
                的内容如下。只需题库编号来定位选题。不会附带个人方案、试做笔记和导师反馈。
              </p>
              <dl className="review-payload">
                <div>
                  <dt>公开选题</dt>
                  <dd>
                    {choice.title} · {choice.question}
                  </dd>
                </div>
                <div>
                  <dt>当前困难</dt>
                  <dd>{outcomes[outcome]}</dd>
                </div>
                <div>
                  <dt>另写疑问</dt>
                  <dd>{checked.success ? checked.data || "不附加问题" : "请修改后再核对"}</dd>
                </div>
              </dl>
              <label>
                <input
                  type="checkbox"
                  checked={school}
                  onChange={(e) => permit(e.target.checked)}
                />
                学校和导师允许我使用 AI 复盘
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                我同意仅本次把上方内容发给{serviceName}
              </label>
            </section>
          </fieldset>
          <div role="status">{busy ? "正在核对题目并准备追问…" : warning}</div>
          <div className="actions">
            {!busy && (
              <button
                type="button"
                className="btn primary"
                disabled={!checked.success || !consent || !school}
                onClick={send}
              >
                确认发送一次
                <ArrowRight size={16} />
              </button>
            )}
            <button type="button" className="text-link" onClick={close}>
              {busy ? "停止等待，回到本地提示" : "取消追问"}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
