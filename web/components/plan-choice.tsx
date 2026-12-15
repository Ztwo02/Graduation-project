"use client"
import { useState, type ReactNode } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { ArrowRight, Check, ChevronRight, Sparkles } from "lucide-react"
import { usePortal } from "./portal"
import { Cover, External } from "./common"
import { levels, period, price, primary, sourceEntry, originalLabel, pathHref } from "@/lib/model"
import { summarize } from "@/lib/coach"
import { conflicts, gapReport } from "@/lib/match"
import { type Picked, type Decision, type Profile, rankPaths } from "@/lib/planner"
import type { Counsel } from "@/lib/mentoring"
import { serviceNames } from "@/lib/services"

const MentorNote = dynamic(() => import("./mentor-note"), {
  loading: () => <p role="status">正在显示追问…</p>,
})
export function Advice({ advice, children }: { advice: Counsel; children?: ReactNode }) {
  const { onlineModel } = usePortal()
  return (
    <div className="plan-advice">
      <h3>
        <Sparkles size={17} />
        {onlineModel ? serviceNames[onlineModel] : "AI"} 辅助建议
      </h3>
      <MentorNote value={advice} />
      {children}
      <p className="plan-help">AI 建议可能有误，请核对实际条件与原作。</p>
    </div>
  )
}

export function Suggested({
  options,
  item,
  profile,
  edit,
  change,
  next,
  advice,
}: {
  options: Picked[]
  item?: Picked
  profile: Profile
  edit: (p: Profile) => void
  change: (p: Picked) => void
  next: () => void
  advice?: Counsel
}) {
  const { catalog } = usePortal()
  const c = profile.conditions
  const anchor = catalog.directions.find((d) => d.id === profile.pin)
  const preferred = catalog.works.find((w) => w.id === c.focus)
  const [count, setCount] = useState(2)
  const reasons = anchor ? conflicts(catalog, anchor, c) : []
  const outside = anchor && !options.some((v) => v.item.id === anchor.id)
  const alternatives = options.filter((v) => v.item.id !== item?.item.id)
  const w = item ? primary(catalog, item.item) : null
  const source = w ? sourceEntry(w) : undefined
  const report = gapReport(catalog, c)
  const trial = report.revision
  const changed = trial ? { ...profile, conditions: { ...c, [trial.key]: trial.value } } : null
  const retry = changed && rankPaths(catalog, changed).length > 0
  const valid = report.message !== "已有方向符合当前条件。" && (!trial || retry)
  return (
    <>
      <h2>{item ? "建议先试这个方向" : "这些条件下暂时没有合适的方向"}</h2>
      <p className="lead">
        {summarize(c)}{" "}
        <button className="text-link" onClick={() => edit(profile)}>
          调整条件
        </button>
      </p>
      {outside ? (
        <p className="anchor-warning">
          原选的「{anchor.title}」
          {reasons.length ? "暂不适合，" + reasons.join("，") : "不符合当前偏好或缺少练习材料"}。
          {item ? "下方备选保留了其余条件。" : ""}
        </p>
      ) : (
        preferred &&
        !options.some((v) => v.item.workIds[0] === preferred.id) && (
          <p className="anchor-warning">《{preferred.title}》暂时没有满足这些条件的方向。</p>
        )
      )}
      {item && w ? (
        <>
          <article className="recommended-study">
            <div>
              <figure className="plan-image">
                <Cover work={w} kind="small" />
              </figure>
              <p className="plan-help">AI 策展配图</p>
            </div>
            <div>
              <h3>{item.item.title}</h3>
              <p className="plan-facts">
                {[levels[item.item.level], period(item.item), price(item.item)].join(" · ")}
              </p>
              <p>{item.item.question}</p>
              <Link
                className="text-link"
                href={pathHref(item.item)}
                target="_blank"
                rel="noopener noreferrer"
              >
                参考《{w.title}》<ArrowRight size={15} />
              </Link>
            </div>
          </article>
          <dl className="plan-logic">
            <div>
              <dt>为什么适合</dt>
              <dd>{item.why}</dd>
            </div>
            <div>
              <dt>先试哪一步</dt>
              <dd>{item.item.studio.choices[advice?.focus ?? item.focus].action}</dd>
            </div>
            <div>
              <dt>最后交什么</dt>
              <dd>{item.item.deliverable}</dd>
            </div>
            <div>
              <dt>需要确认</dt>
              <dd>
                {item.gap}
                {item.item.risk}
              </dd>
            </div>
          </dl>
          <details className="plan-detail">
            <summary>原作能教我什么？</summary>
            <div>
              {w.guide && (
                <>
                  <p>{w.guide.insight}</p>
                  <p>{w.guide.look}</p>
                  <p className="plan-help">{w.guide.boundary}</p>
                </>
              )}
              <External href={w.url}>
                {originalLabel(w)}《{w.original}》
              </External>
              {source && <External href={source.href}>{source.label}</External>}
            </div>
          </details>
          {advice && <Advice advice={advice} />}
          <div className="actions">
            <button className="btn primary" onClick={next}>
              用这个方向定题
              <ArrowRight size={17} />
            </button>
            <button className="text-link" onClick={() => edit(profile)}>
              上一步
            </button>
          </div>
          {!!alternatives.length && (
            <div className="plan-alternatives">
              <h3>换个做法</h3>
              {alternatives.slice(0, count).map((p) => (
                <button key={p.item.id} onClick={() => change(p)}>
                  <span className="mini-cover">
                    <Cover work={primary(catalog, p.item)} kind="small" />
                  </span>
                  <span>
                    <strong>{p.item.title}</strong>
                    <small>
                      {period(p.item)} · {price(p.item)} · {p.item.studio.choices[p.focus].title}
                    </small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))}
              {alternatives.length > count && (
                <button type="button" className="text-link" onClick={() => setCount(count + 4)}>
                  查看更多可行方向
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="anchor-warning">
            {valid ? report.message : "试试调整想做的事，或返回作品展查找其他有练习材料的方向。"}
          </p>
          <div className="actions">
            {trial && changed && retry && (
              <button className="btn primary" onClick={() => edit(changed)}>
                按 {trial.value} {trial.key === "weeks" ? "周" : "元"} 重新确认
              </button>
            )}
            <button className="btn secondary" onClick={() => edit(profile)}>
              返回调整条件
            </button>
          </div>
        </>
      )}
    </>
  )
}

export function Personalize({
  picked,
  value,
  set,
  advice,
  initial,
  back,
  submit,
  ask,
  disable,
  cloud,
}: {
  picked: Picked
  value: Decision
  set: (v: Decision, adopt?: boolean) => void
  advice?: Counsel
  initial?: Counsel
  back: () => void
  submit: () => void
  ask: () => void
  disable: () => void
  cloud: boolean
}) {
  const { onlineModel } = usePortal()
  const lab = picked.item.studio
  const clause = lab.choices[value.focus]
  return (
    <>
      <h2>把题目改成自己的</h2>
      <p className="lead">从「{picked.item.title}」出发，选你拿得到的材料，只验证一个问题。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label className="plan-field">
          <span>{lab.subject}</span>
          <input
            type="text"
            value={value.subject}
            onChange={(e) => set({ ...value, subject: e.target.value })}
            placeholder={"例如" + lab.examples[0] + "，也可以自拟"}
            minLength={2}
            maxLength={18}
            required
          />
        </label>
        <div className="use-example">
          <span>试用示例</span>
          {lab.examples.map((x) => (
            <button
              className="choice"
              key={x}
              type="button"
              aria-pressed={value.subject === x}
              onClick={() => set({ ...value, subject: x })}
            >
              {x}
            </button>
          ))}
        </div>
        <fieldset className="focus-options">
          <legend>你更想弄清哪件事？</legend>
          {lab.choices.map((v, i) => (
            <label key={v.title} className={i === value.focus ? "picked" : ""}>
              <input
                type="radio"
                name="focus"
                checked={i === value.focus}
                onChange={() => set({ ...value, focus: i === 0 ? 0 : 1 })}
              />
              <span>
                <strong>{v.title}</strong>
                <span>{v.question}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="plan-field">
          <span>{initial?.question ?? "这个问题里，你最拿不准的是什么？"}</span>
          <textarea
            rows={2}
            maxLength={42}
            value={value.aim}
            onChange={(e) => set({ ...value, aim: e.target.value })}
            placeholder="选填。说说遇到的困难，不含个人信息。"
          />
        </label>
        {cloud && onlineModel && (
          <>
            <p className="plan-help">
              只将本次确认条件、选择、对象和回答交给{serviceNames[onlineModel]}
              ，不会传送已有草稿和试做记录。
            </p>
            <div className="actions mentor-buttons">
              <button type="button" className="btn secondary" onClick={ask}>
                <Sparkles size={16} />请 AI 帮我缩小范围
              </button>
              <button className="text-link" type="button" onClick={disable}>
                关闭 AI
              </button>
            </div>
          </>
        )}
        {advice && (
          <Advice advice={advice}>
            {advice.focus !== value.focus ? (
              <button
                type="button"
                className="text-link"
                onClick={() => set({ ...value, focus: advice.focus }, true)}
              >
                采纳「{lab.choices[advice.focus].title}」
              </button>
            ) : (
              <p>建议保留当前问题。</p>
            )}
          </Advice>
        )}
        <label className="plan-field criterion">
          <span>{advice?.question ?? "准备怎么判断这一步做对了？"}</span>
          <textarea
            rows={2}
            maxLength={42}
            value={value.criterion ?? ""}
            onChange={(e) => set({ ...value, criterion: e.target.value })}
            placeholder={
              clause.title === "座位预约的时段边界测试"
                ? "选填。例如，重叠的预约提示冲突，刚好接上的能通过。"
                : "选填。举例说明你要比较的两种情况和预期差异。"
            }
          />
          <small className="plan-help">这条判断依据会写进你的方案，只在本机处理。</small>
        </label>
        <div className="personal-preview">
          <strong>
            {value.subject.trim() ? value.subject.trim() + " · " + clause.title : clause.title}
          </strong>
          <p>先试试这一步。{clause.action}</p>
        </div>
        <p className="plan-help">
          保存选定的对象、问题、回答和条件，单独保存在本机。原始描述、AI
          对话和授权不会写入方案。已有讨论单不变。
        </p>
        <div className="actions">
          <button className="btn secondary" type="button" onClick={back}>
            换方向
          </button>
          <button className="btn primary" type="submit">
            生成并保存方案
            <Check size={18} />
          </button>
        </div>
      </form>
    </>
  )
}
