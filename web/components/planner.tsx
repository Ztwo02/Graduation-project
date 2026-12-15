"use client"

import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import dynamic from "next/dynamic"
import { ArrowRight, Check, Plus } from "lucide-react"
import { usePortal } from "./portal"
import {
  fromMessage,
  rankPaths,
  toProfile,
  decisionSchema,
  profileSchema,
  resources,
  hasStudio,
  type Profile,
  type Decision,
  type Picked,
} from "@/lib/planner"
import { sensitive, refusal, concerns } from "@/lib/coach"
import { combined, creditFor, serviceNames, type Assistance } from "@/lib/services"
import { validateCounsel, shortlist, answerSchema, type Turn, type Counsel } from "@/lib/mentoring"
import { issues } from "@/lib/selection"
import { asProfile, newProject, type Project } from "@/lib/projects"
import { Describe, Conditions, Consent } from "./plan-input"
import { Personalize, Suggested } from "./plan-choice"
import { Practice } from "./practice"

const LabDesk = dynamic(() => import("./lab-desk"), {
  loading: () => <p role="status">正在准备练习…</p>,
})
const steps = ["说说想法", "确认条件", "参考作品", "确定问题", "行动方案"]
type Stage = 0 | 1 | 2 | 3 | 4
const blank: Decision = { subject: "", aim: "", focus: 0 }

export default function Planner() {
  const params = useSearchParams()
  const {
    catalog,
    starter,
    setStarter,
    shelf,
    change,
    onlineModel,
    revisionIssue,
    verify,
    storage,
  } = usePortal()
  const id = params.get("direction")
  const pinned = catalog.directions.find((d) => d.id === id && hasStudio(d))
  const workKey = pinned?.workIds[0] ?? params.get("work")
  const w = catalog.works.find((w) => w.id === workKey)
  const ready = catalog.directions.some(hasStudio)
  const [stage, move] = useState<Stage>(w && ready ? 1 : 0)
  const seed = pinned && starter?.profile.pin === pinned.id ? starter : undefined
  const [profile, edit] = useState<Profile>(
    () =>
      seed?.profile ??
      toProfile(w ? { field: w.field, industry: w.industry, focus: w.id } : {}, pinned?.id),
  )
  const [idea, setIdea] = useState("")
  const [decision, setDecision] = useState<Decision>(blank)
  // Keep unfinished answers in this mounted session only. Switching a question
  // must not attribute a test criterion to a different question.
  const answers = useRef(new Map<string, Decision>())
  const [selected, select] = useState<string>()
  const [record, chooseRecord] = useState<string>()
  const [allowed, setAllowed] = useState<[boolean, boolean]>([false, false])
  const [question, recommend] = useState<Counsel>()
  const [advice, respond] = useState<Counsel>()
  const [used, setUsed] = useState<Assistance>(seed?.service ? serviceNames[seed.service] : false)
  const [warning, report] = useState("")
  const [error, warn] = useState("")
  const [busy, working] = useState<"check" | "select" | "refine">()
  const request = useRef<AbortController | null>(null)
  const head = useRef<HTMLDivElement>(null)
  const alert = useRef<HTMLParagraphElement>(null)
  const cloud = !!onlineModel && allowed[0] && allowed[1]
  const lastProject =
    shelf.projects.find((p) => p.key === shelf.recentProject) ?? shelf.projects.at(0)
  const active = shelf.projects.find((p) => p.key === record)
  const choices =
    (stage === 2 || stage === 3) && profileSchema.safeParse(profile).success
      ? rankPaths(catalog, profile)
      : []
  const item = choices.find((p) => p.item.id === selected) ?? choices[0]
  const startOver = () => {
    answers.current.clear()
    request.current?.abort()
    working(undefined)
    select(undefined)
    setIdea("")
    setDecision(blank)
    edit(toProfile())
    setAllowed([false, false])
    chooseRecord(undefined)
    setUsed(false)
    recommend(undefined)
    respond(undefined)
    go(0)
  }
  useEffect(() => {
    setStarter(undefined)
    return () => request.current?.abort()
  }, [])
  useEffect(() => {
    if (error) alert.current?.focus()
  }, [error, busy])
  const reveal = () => {
    requestAnimationFrame(() => {
      const node = head.current
      if (!node) return
      node.querySelector<HTMLElement>("h2")?.setAttribute("tabindex", "-1")
      node.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
      const step = matchMedia("(max-width: 840px)").matches
        ? (node.closest(".desk")?.querySelector(".desk-nav") ?? node)
        : node
      step.scrollIntoView({ block: "start" })
    })
  }
  function go(step: Stage) {
    warn("")
    report("")
    move(step)
    reveal()
  }
  function enter(manual = false) {
    if (!manual && (sensitive(idea) || refusal(idea)))
      return warn(sensitive(idea) ? concerns.sensitive : concerns.refusal)
    answers.current.clear()
    edit(manual ? toProfile() : fromMessage(idea))
    setUsed(false)
    recommend(undefined)
    respond(undefined)
    setAllowed([false, false])
    go(1)
  }
  function conditions(next: Profile) {
    edit(next)
    recommend(undefined)
    respond(undefined)
    select(undefined)
    setDecision(blank)
    go(1)
  }
  function changeChoice(p: Picked) {
    select(p.item.id)
    setDecision(blank)
    respond(undefined)
    warn("")
    report("")
    reveal()
  }
  function choose(p: Picked) {
    const suggestion = question?.id === p.item.id ? question : undefined
    setDecision(answers.current.get(p.item.id) ?? { ...blank, focus: suggestion?.focus ?? p.focus })
    select(p.item.id)
    go(3)
  }
  function updateAnswer(key: string, values: Decision, adopt = false) {
    warn("")
    report("")
    let next = values
    if (values.focus !== decision.focus) {
      answers.current.set(key + "/" + decision.focus, decision)
      const old = answers.current.get(key + "/" + values.focus)
      const match = old?.subject === values.subject ? old : undefined
      next = {
        ...values,
        aim: adopt ? decision.aim : (match?.aim ?? ""),
        criterion: match?.criterion,
      }
    }
    if (
      values.subject !== decision.subject ||
      values.aim !== decision.aim ||
      (values.focus !== decision.focus && !adopt)
    )
      respond(undefined)
    answers.current.set(key, next)
    setDecision(next)
  }
  function validate() {
    if (!decisionSchema.safeParse(decision).success) {
      const text = [decision.subject, decision.aim, decision.criterion].join(" ")
      warn(
        sensitive(text)
          ? concerns.sensitive
          : refusal(text)
            ? concerns.refusal
            : decision.subject.trim().length < 2
              ? "请用 2 至 18 个字写一个具体对象。"
              : "请检查输入长度，去掉特殊符号和换行。",
      )
      return false
    }
    return true
  }
  function begin() {
    request.current?.abort()
    request.current = new AbortController()
    warn("")
    report("")
    working("check")
    return request.current.signal
  }
  async function consult(turn: Turn, useModel = cloud) {
    const interest = turn.profile.conditions.interest ?? ""
    if (sensitive(interest) || refusal(interest))
      return warn(sensitive(interest) ? concerns.sensitive : concerns.refusal)
    if (!profileSchema.safeParse(turn.profile).success) return warn("请核对可用周数、预算和人数。")
    const signal = begin()
    if (turn.stage === "refine") respond(undefined)
    const fallback = () => {
      if (turn.stage === "select") {
        recommend(undefined)
        respond(undefined)
        select(undefined)
        go(2)
      }
    }
    try {
      if (!(await verify()) || signal.aborted) return
      const pool = shortlist(catalog, turn)
      if (!pool.length || !onlineModel || !useModel) {
        fallback()
        return
      }
      working(turn.stage)
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([signal, AbortSignal.timeout(15500)]),
        body: JSON.stringify({
          service: onlineModel,
          mode: "mentor",
          turn,
          permitted: true,
          consent: true,
        }),
      })
      if (!response.ok) throw Error()
      const reply = answerSchema.parse(await response.json())
      if (signal.aborted || !(await verify()) || signal.aborted) return
      if (reply.via === "rules") {
        fallback()
        report(issues[reply.issue ?? "unavailable"])
        return
      }
      const value = validateCounsel(reply.counsel, pool, turn)
      setUsed(combined(used, serviceNames[onlineModel]))
      if (turn.stage === "select") {
        select(value.id)
        recommend(value)
        respond(undefined)
        go(2)
      } else respond(value)
    } catch {
      if (signal.aborted || !(await verify()) || signal.aborted) return
      fallback()
      report("AI 暂时未能给出可核对的建议，仍可以按本地步骤继续。")
    } finally {
      if (!signal.aborted) working(undefined)
    }
  }
  function disable() {
    const at = busy
    request.current?.abort()
    working(undefined)
    setAllowed([false, false])
    respond(undefined)
    if (at === "select") void consult({ stage: "select", profile }, false)
  }
  async function save(p: Picked) {
    if (!validate()) return
    const signal = begin()
    try {
      if (!(await verify()) || signal.aborted) return
      const data = newProject(p.item, profile, decision, used)
      change({ type: "project", value: data })
      if (onlineModel && creditFor(data.aided).includes(serviceNames[onlineModel]))
        change({ type: "assisted", id: p.item.id, service: onlineModel })
      setAllowed([false, false])
      answers.current.clear()
      chooseRecord(data.key)
      go(4)
    } catch {
      warn("没有保存成功，请检查输入后重试。")
    } finally {
      if (!signal.aborted) working(undefined)
    }
  }
  function revise(project: Project) {
    answers.current.clear()
    answers.current.set(project.direction, project.decision)
    chooseRecord(undefined)
    setIdea("")
    setAllowed([false, false])
    setUsed(project.aided)
    recommend(undefined)
    respond(undefined)
    select(project.direction)
    edit(asProfile(project))
    setDecision(project.decision)
    go(3)
  }
  function resume(key: string) {
    answers.current.clear()
    setAllowed([false, false])
    chooseRecord(key)
    go(4)
  }
  const lab = params.get("lab")
  if (lab && !workKey && stage === 0) return <LabDesk id={lab} />
  const proposed = item && question?.id === item.item.id ? question : undefined
  return (
    <div className="plan-workspace">
      <aside aria-label="定制方案进度">
        <ol className="plan-steps">
          {steps.map((name, i) => (
            <li key={name} aria-current={stage === i ? "step" : undefined} data-done={i < stage}>
              <span>{i < stage ? <Check size={14} /> : i + 1}</span>
              {name}
            </li>
          ))}
        </ol>
        {(!!shelf.projects.length || stage > 0) && (
          <div className="plan-switch">
            {stage > 0 && (
              <button type="button" disabled={!!busy} onClick={startOver} className="text-link">
                <Plus size={16} />
                重新选题
              </button>
            )}
            {shelf.projects.length > 0 && (
              <label>
                我的方案
                <select
                  disabled={!!busy}
                  aria-label="继续已存方案"
                  value={active?.key ?? ""}
                  onChange={(e) => {
                    if (e.target.value) resume(e.target.value)
                  }}
                >
                  <option value="" disabled>
                    继续已存方案（{shelf.projects.length}）
                  </option>
                  {shelf.projects.map((p, index) => (
                    <option key={p.key} value={p.key}>
                      {shelf.projects.length - index} · {p.decision.subject} · {p.choice}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </aside>
      <div className="plan-flow" ref={head}>
        {((id && !pinned) || (workKey && !w)) && stage !== 4 && (
          <p className="anchor-warning">原方向已暂停或还没有定制练习。可以重新选题。</p>
        )}
        {warning && (
          <p role="status" className="anchor-warning">
            {warning}
          </p>
        )}
        {error && (
          <p ref={alert} tabIndex={-1} role="alert" className="form-error">
            {error}
          </p>
        )}
        {revisionIssue && <p className="form-error">{revisionIssue}</p>}
        <fieldset className="flow-content" disabled={!!busy} aria-busy={!!busy}>
          {stage === 0 && (
            <>
              {lastProject && (
                <button
                  type="button"
                  className="plan-continue"
                  onClick={() => resume(lastProject.key)}
                >
                  继续上次的「{lastProject.decision.subject}」<ArrowRight size={17} />
                </button>
              )}
              {ready ? (
                <Describe
                  idea={idea}
                  setIdea={setIdea}
                  next={() => enter()}
                  manual={() => enter(true)}
                />
              ) : (
                <>
                  <h2>这版作品库还没有定制练习</h2>
                  <p className="lead">
                    仍可查看作品、比较方向和编辑讨论单。已存方案的试做记录可以从上方打开。
                  </p>
                  <Link className="btn primary" href="/#exhibits">
                    浏览现有作品
                    <ArrowRight size={17} />
                  </Link>
                </>
              )}
            </>
          )}
          {stage === 1 && (
            <Conditions
              profile={profile}
              edit={edit}
              back={() => go(0)}
              proceed={() => consult({ stage: "select", profile })}
            >
              <Consent allowed={allowed} change={setAllowed} />
            </Conditions>
          )}
          {stage === 2 && (
            <Suggested
              item={item}
              options={choices}
              profile={profile}
              edit={conditions}
              change={changeChoice}
              next={() => item && choose(item)}
              advice={proposed}
            />
          )}
          {stage === 3 && item && (
            <Personalize
              picked={item}
              value={decision}
              initial={proposed}
              advice={advice}
              set={(values, adopt) => updateAnswer(item.item.id, values, adopt)}
              back={() => go(2)}
              cloud={cloud}
              disable={disable}
              submit={() => save(item)}
              ask={() => {
                if (validate())
                  void consult({
                    stage: "refine",
                    profile,
                    id: item.item.id,
                    subject: decision.subject,
                    answer: decision.aim,
                    focus: decision.focus,
                  })
              }}
            />
          )}
          {stage === 3 && !item && (
            <p className="anchor-warning">
              暂时无法继续这个方向，请重新选择条件。
              <button className="text-link" onClick={() => conditions(profile)}>
                核对条件
              </button>
            </p>
          )}
          {stage === 4 &&
            (active ? (
              <Practice
                key={active.key}
                project={active}
                revise={() => revise(active)}
                startOver={startOver}
              />
            ) : (
              <p role="status">
                这份方案已被删除。
                <Link href="/desk?tab=plan" onClick={startOver}>
                  重新选题
                </Link>
              </p>
            ))}
        </fieldset>
        {busy && (
          <div className="consult-wait" role="status">
            <span>
              {busy === "check"
                ? "正在核对来源…"
                : busy === "select"
                  ? "正在从可行方向里挑选…"
                  : "正在梳理你的具体困难…"}
            </span>
            {busy !== "check" && (
              <button className="text-link" onClick={disable}>
                停止并使用本地步骤
              </button>
            )}
          </div>
        )}
        {storage !== "local" && (
          <p className="plan-help">
            当前只在{storage === "session" ? "这个标签页" : "本页"}暂存，请及时导出。
          </p>
        )}
      </div>
    </div>
  )
}
