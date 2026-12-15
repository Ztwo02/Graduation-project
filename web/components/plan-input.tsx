"use client"

import { useRef, type ReactNode } from "react"
import Link from "next/link"
import { labFor, labHref } from "@/lib/labs"
import { ArrowRight, ChevronRight, Sparkles, MousePointerClick } from "lucide-react"
import { usePortal } from "./portal"
import { Cover } from "./common"
import { resources, skills, type Profile } from "@/lib/planner"
import { fields, levels, sectors, skillLabels, resourceLabels, type Constraints } from "@/lib/model"
import { recipient, serviceNames } from "@/lib/services"

const prompts = [
  ["study-room", "我学计算机，会一点编程，想做校园自习室预约，只有四周，零预算。"],
  ["xiangbo", "我学设计，喜欢博物馆和插画，会排版，想做一张文物折页。"],
  ["returns", "我学经管，会用 Excel，想比较网店的退货运费，没法访谈。"],
]

export function Describe({
  idea,
  setIdea,
  next,
  manual,
}: {
  idea: string
  setIdea: (s: string) => void
  next: () => void
  manual: () => void
}) {
  const { catalog } = usePortal()
  const ref = useRef<HTMLTextAreaElement>(null)
  const firstLab = catalog.directions.map((d) => labFor(d, 0)).find(Boolean)
  return (
    <>
      <h2>你想做什么样的毕设？</h2>
      <p className="lead">
        先说一个兴趣，或者一个想解决的小麻烦。一起把它变成题目和今天能动手的任务。
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          next()
        }}
      >
        <label className="plan-field">
          <span>说说你的想法</span>
          <textarea
            rows={3}
            value={idea}
            maxLength={180}
            ref={ref}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="比如，我学计算机，会一点 Python。想做个图书馆的小工具，一个人，只有四周。"
          />
        </label>
        <p className="plan-help">
          本步只在浏览器里整理。请勿写入姓名、学号、联系方式或未公开的资料。
        </p>
        <div className="actions">
          <button className="btn primary" type="submit" disabled={!idea.trim()}>
            梳理我的条件
            <ArrowRight size={17} />
          </button>
          <button type="button" className="text-link" onClick={manual}>
            还没想好，直接选条件
          </button>
        </div>
      </form>
      <div className="example-intro">
        <h3 className="sample-heading">也可以从一句示例开始</h3>
        {firstLab && (
          <Link className="text-link" href={labHref(firstLab.id)}>
            <MousePointerClick size={17} />
            先动手试一次
          </Link>
        )}
      </div>
      <div className="plan-examples">
        {prompts.map(([id, prompt]) => {
          const w = catalog.works.find((v) => v.id === id)
          return (
            w && (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setIdea(prompt)
                  ref.current?.focus()
                }}
              >
                <span className="mini-cover">
                  <Cover work={w} kind="small" />
                </span>
                <span>{prompt}</span>
                <ChevronRight size={18} />
              </button>
            )
          )
        })}
      </div>
    </>
  )
}

const values = [
  ["weeks", "可用周数", "周", 1, 104],
  ["budget", "预算上限", "元", 0, 1000000],
  ["teamSize", "团队人数", "人", 1, 50],
] as const

function toggle<T>(list: T[], key: T) {
  return list.includes(key) ? list.filter((x) => x !== key) : [...list, key]
}

export function Conditions({
  profile,
  edit,
  back,
  proceed,
  children,
}: {
  profile: Profile
  edit: (p: Profile) => void
  back: () => void
  proceed: () => void
  children?: ReactNode
}) {
  const { catalog } = usePortal()
  const c = profile.conditions
  const item = catalog.directions.find((d) => d.id === profile.pin)
  const w = catalog.works.find((w) => w.id === c.focus)
  function set(patch: Partial<Constraints>) {
    edit({ ...profile, conditions: { ...c, ...patch } })
  }
  const excluded = c.excluded ?? []
  return (
    <>
      <h2>这次毕设，你能用上什么？</h2>
      <p className="lead">
        核对时间、预算和技能。没说过的条件先按单人、六周、零额外预算试算，均可修改。
      </p>
      {w && (
        <div className="plan-anchor">
          <span className="mini-cover">
            <Cover work={w} kind="small" />
          </span>
          <div>
            <strong>{item?.title ?? w.title}</strong>
            <p>优先从《{w.title}》出发</p>
          </div>
          <button
            type="button"
            className="text-link"
            onClick={() =>
              edit({ ...profile, pin: undefined, conditions: { ...c, focus: undefined } })
            }
          >
            取消优先
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          proceed()
        }}
      >
        <div className="plan-grid">
          <label className="plan-field">
            <span>专业方向</span>
            <select
              value={c.field ?? ""}
              onChange={(e) =>
                set({ field: (e.target.value || undefined) as Constraints["field"] })
              }
            >
              <option value="">不限专业</option>
              {Object.entries(fields).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="plan-field">
            <span>感兴趣的行业</span>
            <select
              value={c.industry ?? ""}
              onChange={(e) =>
                set({ industry: (e.target.value || undefined) as Constraints["industry"] })
              }
            >
              <option value="">不限行业</option>
              {Object.entries(sectors).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="plan-field">
            <span>最高难度</span>
            <select
              value={c.level ?? 0}
              onChange={(e) => set({ level: Number(e.target.value) || undefined })}
            >
              <option value={0}>不限难度</option>
              {levels.map(
                (v, i) =>
                  i > 0 && (
                    <option key={v} value={i}>
                      {v}
                    </option>
                  ),
              )}
            </select>
          </label>
        </div>
        <label className="plan-field">
          <span>兴趣或想解决的问题</span>
          <textarea
            rows={2}
            maxLength={180}
            value={c.interest ?? ""}
            onChange={(e) => set({ interest: e.target.value })}
            placeholder="拿不定主意时可以先留空。"
          />
        </label>
        <fieldset className="plan-skills">
          <legend>
            哪些能力能用得上？<span>可多选，还没学过可以跳过</span>
          </legend>
          <div>
            {skills.map((k) => {
              const active = profile.skills.includes(k)
              return (
                <button
                  key={k}
                  type="button"
                  className="choice"
                  aria-pressed={active}
                  onClick={() => edit({ ...profile, skills: toggle(profile.skills, k) })}
                >
                  {skillLabels[k]}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="plan-grid compact">
          {values.map(([key, label, unit, min, max]) => (
            <label className="plan-field" key={key}>
              <span>{label}</span>
              <div>
                <input
                  aria-label={label}
                  type="number"
                  inputMode="numeric"
                  min={min}
                  max={max}
                  step={1}
                  required
                  value={Number.isNaN(c[key]) ? "" : c[key]}
                  onChange={(e) => set({ [key]: e.target.valueAsNumber })}
                />
                <span>{unit}</span>
              </div>
            </label>
          ))}
        </div>
        <fieldset className="plan-access">
          <legend>你确认能获得哪些资源？</legend>
          <p className="plan-help">没勾选的资源不会列为必需条件。不确定时先留空。</p>
          <div>
            {resources.map((r) => (
              <label key={r}>
                <input
                  type="checkbox"
                  checked={!excluded.includes(r)}
                  onChange={() => set({ excluded: toggle(excluded, r) })}
                />
                {resourceLabels[r]}
              </label>
            ))}
          </div>
        </fieldset>
        {children}
        <div className="actions">
          <button type="button" className="btn secondary" onClick={back}>
            返回
          </button>
          <button type="submit" className="btn primary">
            找适合我的方向
            <ArrowRight size={17} />
          </button>
        </div>
      </form>
    </>
  )
}

export function Consent({
  allowed,
  change,
}: {
  allowed: [boolean, boolean]
  change: (v: [boolean, boolean]) => void
}) {
  const { onlineModel } = usePortal()
  if (!onlineModel)
    return <p className="plan-help ai-status">当前使用本地规则，未连接 AI。你仍能完成全部步骤。</p>
  return (
    <section className="plan-consent">
      <strong>
        <Sparkles size={17} />
        {serviceNames[onlineModel]} 导师追问（可选）
      </strong>
      <p>
        勾选两项后，下一步会将上方条件、技能和候选方向发给{recipient(onlineModel)}
        。后续追问还会发送你确认的对象和回答。不会发送个人笔记和讨论单。可随时关闭，默认只在本机匹配。
      </p>
      <label>
        <input
          type="checkbox"
          checked={allowed[0]}
          onChange={(e) => change([e.target.checked, allowed[1]])}
        />
        学校和导师允许我在选题时使用 AI
      </label>
      <label>
        <input
          type="checkbox"
          checked={allowed[1]}
          onChange={(e) => change([allowed[0], e.target.checked])}
        />
        我同意本轮将上述信息交给{serviceNames[onlineModel]}处理
      </label>
    </section>
  )
}
