"use client"
import Link from "next/link"
import { useState, useRef, useLayoutEffect, type ReactNode } from "react"
import { ArrowRight, ChevronDown, Plus, Trash2 } from "lucide-react"
import {
  newFeature,
  newEntity,
  newTask,
  newExample,
  accessNames,
  type AccessMode,
  caseKinds,
  priorities,
  trackNames,
  type DesignEdit,
  type Blueprint,
  type Track,
  type TestExample,
  type Feature,
  type Group,
  type Replacement,
} from "@/lib/blueprint"
import { referenceFor, type ComputingRoute } from "@/lib/computing"
import { guidance } from "@/lib/technical-guidance"
import {
  dataUses,
  inspectDesign,
  proposedWeek,
  completeCase,
  firstFeatures,
} from "@/lib/design-review"
import { pathHref, sourceLabels } from "@/lib/model"
import { Dialog } from "./common"
import { Trace } from "./cs-browser"
import { usePortal } from "./portal"

type Sheet = { b: Blueprint; write: (e: DesignEdit) => void }
export function Field({
  label,
  value,
  set,
  hint,
  rows = 2,
  limit = 320,
}: {
  label: string
  value: string
  set: (s: string) => void
  hint: string
  rows?: number
  limit?: number
}) {
  const props = { "aria-label": label, value, placeholder: hint, maxLength: limit }
  return (
    <label className="cs-field">
      <span>
        {label}
        {value.length >= limit - 25 && (
          <small>
            {value.length} / {limit}
          </small>
        )}
      </span>
      {rows === 1 ? (
        <input {...props} onChange={(e) => set(e.target.value)} />
      ) : (
        <span className="cs-elastic" data-copy={value || hint}>
          <textarea {...props} rows={rows} onChange={(e) => set(e.target.value)} />
        </span>
      )}
    </label>
  )
}

function WorkedExample({ track }: { track: Track }) {
  const {
    example: [name, module, logic],
    record: [data, fields, rule],
    tests,
    call,
    first,
  } = guidance[track]
  return (
    <details className="cs-more">
      <summary>
        看一个{trackNames[track]}的拆解示例
        <ChevronDown size={16} />
      </summary>
      <p>用「{name}」说明怎么把一个想法拆小。这里的例子只供参考，不会写入你的方案。</p>
      <dl className="cs-facts">
        <div>
          <dt>首版模块</dt>
          <dd>
            {module}。{logic}
          </dd>
        </div>
        <div>
          <dt>数据</dt>
          <dd>
            {data} · {fields}
            <p>{rule}</p>
          </dd>
        </div>
        <div>
          <dt>一次调用</dt>
          <dd>{call}</dd>
        </div>
        {tests.map(([input, expected], i) => (
          <div key={input}>
            <dt>{i === 0 ? "常规测试" : "再换个条件"}</dt>
            <dd>
              {input} → {expected}
            </dd>
          </div>
        ))}
        <div>
          <dt>今天先做</dt>
          <dd>{first}</dd>
        </div>
      </dl>
    </details>
  )
}

export function IdeaFields({
  b,
  write,
  routes,
  refRoute,
}: Sheet & { routes: ComputingRoute[]; refRoute?: ComputingRoute }) {
  const { revisionIssue } = usePortal()
  const o = b.overview
  const tips = guidance[b.track]
  const [replace, choose] = useState<string>()
  const draft = (patch: Partial<typeof o>) => write({ kind: "overview", patch })
  function selectStack(stack: string) {
    if (o.stack && stack !== o.stack) {
      choose(stack)
      return
    }
    draft({ stack })
  }
  return (
    <>
      <p className="cs-sub">
        {b.origin
          ? "示例可以逐项改写。先换成你要解决的问题，注明自己的改动。"
          : "先确定谁会用、哪一步要改善。可以从任意一节开始，内容随时能改。"}
      </p>
      <div className="cs-pair cs-title-pair">
        <Field
          label="暂定题目"
          value={o.title}
          set={(title) => draft({ title })}
          hint="用一句话描述想做的系统或实验"
          rows={1}
          limit={90}
        />
        <label className="cs-field">
          技术方向
          <select
            value={b.track}
            onChange={(e) => write({ kind: "track", value: e.target.value as Track })}
          >
            {Object.entries(trackNames).map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="cs-pair">
        <Field
          label="使用对象与场景"
          value={o.audience}
          set={(audience) => draft({ audience })}
          hint="例如，第一次在校内借设备的学生"
        />
        <Field
          label="核心问题"
          value={o.goal}
          set={(goal) => draft({ goal })}
          hint={tips.question}
        />
      </div>
      {!b.origin && <WorkedExample track={b.track} />}
      <Field
        label="我的改法"
        value={o.difference}
        set={(difference) => draft({ difference })}
        hint="改变一个对象、条件或方法。与什么比较？怎么判断改动是否有用？"
      />
      <p className="cs-hint">{tips.question}</p>
      <h4>准备怎么实现</h4>
      <Field
        label="技术栈"
        value={o.stack}
        set={(stack) => draft({ stack })}
        rows={1}
        hint="可直接填写，也可从下方选一套再改"
      />
      <details className="cs-more" open={!b.origin || undefined}>
        <summary>
          比较两种技术选择
          <ChevronDown size={16} />
        </summary>
        {tips.options.map(([stack, reason]) => (
          <div key={stack} className="cs-pick-stack">
            <p>
              <strong>{stack}</strong>
              <span>{reason}</span>
            </p>
            <button
              className="btn secondary"
              aria-pressed={stack === o.stack}
              onClick={() => selectStack(stack)}
            >
              {stack === o.stack ? "已选" : "选用"}
            </button>
          </div>
        ))}
      </details>
      {replace && (
        <Dialog
          title="替换技术栈？"
          styleName="search-panel confirm-panel"
          onClose={() => choose(undefined)}
        >
          <p>将现有技术栈换为「{replace}」。保留取舍理由、模块和用例，请核对它们是否仍然适用。</p>
          <div className="actions">
            <button className="btn secondary" onClick={() => choose(undefined)}>
              取消
            </button>
            <button
              className="btn primary"
              onClick={() => {
                draft({ stack: replace })
                choose(undefined)
              }}
            >
              确认替换
            </button>
          </div>
        </Dialog>
      )}
      <Field
        label="取舍理由"
        value={o.reason}
        set={(reason) => draft({ reason })}
        hint="这套工具适合哪一步？受设备、技能或时间限制，这次不验证什么？"
      />
      <h4>参考作品</h4>
      {!b.origin && (
        <>
          <p className="cs-hint">
            可选。只加出处，保留你已填写的内容。更换技术方向不会替换参考作品。
          </p>
          <label className="cs-field">
            选一个方向作参照
            <select
              value={b.reading?.direction ?? ""}
              onChange={(e) => {
                const r = routes.find((row) => row.item.id === e.target.value)
                write({ kind: "reading", value: r ? referenceFor(r) : null })
              }}
            >
              <option value="">不引用作品</option>
              {b.reading && !refRoute && (
                <option disabled value={b.reading.direction}>
                  原引用待核对
                </option>
              )}
              {routes
                .filter((r) => refRoute || r.item.id !== b.reading?.direction)
                .map((r) => (
                  <option disabled={!!revisionIssue} value={r.item.id} key={r.item.id}>
                    {trackNames[r.track]} · {r.item.title}
                  </option>
                ))}
            </select>
          </label>
        </>
      )}
      {refRoute && (
        <div className="cs-source">
          <Link
            className="text-link"
            href={pathHref(refRoute.item)}
            target="_blank"
            rel="noopener noreferrer"
          >
            《{refRoute.work.title}》 · {sourceLabels[refRoute.work.source]}
            <ArrowRight size={15} />
          </Link>
          <p className="tip">
            {refRoute.work.guide?.insight} {refRoute.work.guide?.boundary}
          </p>
          <p className="tip">
            「{refRoute.item.title}
            」是编辑拟定的方向。示例中的代码思路和测试数据不代表原作者的实现。
          </p>
        </div>
      )}
    </>
  )
}

function Entry({
  group,
  id,
  index,
  write,
  title,
  lock,
  children,
}: {
  group: Group
  id: string
  index: number
  title: string
  write: Sheet["write"]
  lock?: boolean
  children: ReactNode
}) {
  const [confirm, set] = useState(false)
  const label = title + " " + (index + 1)
  return (
    <fieldset className="cs-row" id={"row-" + id}>
      <legend className="sr-only">{label}</legend>
      <div className="cs-row-top">
        <strong>{label}</strong>
        {!lock && (
          <button className="text-link erase" aria-label={"删除" + label} onClick={() => set(true)}>
            <Trash2 size={15} />
            删除
          </button>
        )}
      </div>
      {children}
      {lock && (
        <p className="cs-hint">
          已有用例引用。要删除此项，请先在测试用例中解除关联，也可以改成以后再做。
        </p>
      )}
      {confirm && (
        <Dialog
          title={"删除" + label + "？"}
          styleName="search-panel confirm-panel"
          onClose={() => set(false)}
        >
          <p>
            删除后无法恢复。
            {group === "features" || group === "entities" ? "这项的读写关系也会移除。" : ""}
            其余条目会保留。
          </p>
          <div className="actions">
            <button className="btn secondary" onClick={() => set(false)}>
              取消
            </button>
            <button
              className="btn danger"
              onClick={() => {
                write({ kind: "remove", group, id })
                set(false)
              }}
            >
              确认删除
            </button>
          </div>
        </Dialog>
      )}
    </fieldset>
  )
}
// Focus a new row in the same commit that renders it. Waiting until the
// next frame can steal focus back after the student has moved to field two.
function useRowFocus() {
  const pending = useRef<string | null>(null)
  useLayoutEffect(() => {
    const id = pending.current
    if (!id) return
    pending.current = null
    document
      .getElementById("row-" + id)
      ?.querySelector<HTMLElement>("input:not([type=checkbox]),textarea")
      ?.focus()
  })
  return (id: string) => {
    pending.current = id
  }
}
export function FeatureFields({ b, write }: Sheet) {
  const focusRow = useRowFocus()
  const tips = guidance[b.track].example
  return (
    <>
      <p className="cs-sub">
        首版只留能演示核心问题的功能。改成以后再做或这次不做，会保留文字和用例，移出首版测试范围。
      </p>
      {b.features.map((f, i) => {
        const patch = (patch: Partial<Omit<Feature, "id">>) =>
          write({ kind: "features", id: f.id, patch })
        return (
          <Entry
            key={f.id}
            title="功能"
            group="features"
            id={f.id}
            index={i}
            write={write}
            lock={b.cases.some((c) => c.feature === f.id)}
          >
            <div className="options" role="group" aria-label="功能取舍">
              {Object.entries(priorities).map(([k, t]) => (
                <button
                  key={k}
                  className="choice"
                  aria-pressed={k === f.priority}
                  onClick={() => patch({ priority: k as Feature["priority"] })}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="cs-pair">
              <Field
                label="功能名称"
                value={f.name}
                set={(name) => patch({ name })}
                rows={1}
                hint={tips[0]}
              />
              <Field
                label="负责模块"
                value={f.module}
                set={(module) => patch({ module })}
                rows={1}
                hint={tips[1]}
              />
            </div>
            <Field
              label={f.priority === "first" ? "处理规则" : "暂缓或舍弃的原因"}
              value={f.priority === "first" ? f.logic : f.deferral}
              set={(text) => patch(f.priority === "first" ? { logic: text } : { deferral: text })}
              hint={f.priority === "first" ? tips[2] : "需要哪些暂时没有的条件？"}
            />
          </Entry>
        )
      })}
      <button
        className="btn secondary cs-add"
        onClick={() => {
          const value = newFeature()
          focusRow(value.id)
          write({ kind: "addFeature", value })
        }}
      >
        <Plus size={16} />
        添加功能
      </button>
    </>
  )
}

export function DataFields({ b, write }: Sheet) {
  const focusRow = useRowFocus()
  const core = firstFeatures(b)
  const tips = guidance[b.track]
  return (
    <>
      <p className="cs-sub">
        一条数据可以是表里的一行、文件里的一条记录或一帧画面的坐标。先写最少字段，注明单位和约束。
      </p>
      {b.entities.map((e, i) => (
        <Entry key={e.id} group="entities" title="数据" id={e.id} index={i} write={write}>
          <div className="cs-pair">
            <Field
              label="数据名称"
              value={e.name}
              set={(name) => write({ kind: "entities", id: e.id, patch: { name } })}
              rows={1}
              hint={tips.record[0]}
            />
            <Field
              label="字段与单位"
              value={e.fields}
              set={(fields) => write({ kind: "entities", id: e.id, patch: { fields } })}
              rows={1}
              hint={tips.record[1]}
            />
          </div>
          <Field
            label="约束与关系"
            value={e.constraint}
            set={(constraint) => write({ kind: "entities", id: e.id, patch: { constraint } })}
            hint={tips.record[2]}
          />
          <div className="cs-access">
            <p>首版模块如何使用这项数据？</p>
            {core.length ? (
              core.map((f, index) => (
                <label key={f.id}>
                  <span>
                    {index + 1} · {f.module.trim() || f.name.trim() || "未命名模块"}
                    {f.name.trim() && f.module.trim() && f.name !== f.module
                      ? "（" + f.name.trim() + "）"
                      : ""}
                  </span>
                  <select
                    data-access={f.id}
                    value={
                      b.access.find((a) => a.feature === f.id && a.entity === e.id)?.mode ?? ""
                    }
                    onChange={(event) =>
                      write({
                        kind: "access",
                        feature: f.id,
                        entity: e.id,
                        mode: (event.currentTarget.value as AccessMode) || null,
                      })
                    }
                  >
                    <option value="">不使用</option>
                    {Object.entries(accessNames).map(([k, t]) => (
                      <option key={k} value={k}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              ))
            ) : (
              <p className="cs-hint">先在“功能与模块”中选一项首版功能。</p>
            )}
          </div>
        </Entry>
      ))}
      <button
        className="btn secondary cs-add"
        onClick={() => {
          const value = newEntity()
          focusRow(value.id)
          write({ kind: "addEntity", value })
        }}
      >
        <Plus size={16} />
        添加数据
      </button>
      <h4>约定一次调用</h4>
      <Field
        label="接口或函数的输入与输出"
        value={b.overview.contract}
        set={(contract) => write({ kind: "overview", patch: { contract } })}
        hint={tips.call}
      />
      <Field
        label="异常处理"
        value={b.overview.failure}
        set={(failure) => write({ kind: "overview", patch: { failure } })}
        hint={tips.failure}
      />
    </>
  )
}
export function TestFields({ b, write }: Sheet) {
  const focusRow = useRowFocus()
  const tips = guidance[b.track]
  const { core, missing, covered, active } = inspectDesign(b)
  const [selection, select] = useState<{ id: string; reveal: boolean }>()
  const selected =
    active.find((t) => t.id === selection?.id) ?? active.find(completeCase) ?? active[0]
  const preview = useRef<HTMLElement>(null)
  function focus(id: string, reveal = false) {
    select({ id, reveal })
  }
  // Explicit preview requests move focus after the new content is rendered.
  // Typing only updates the preview visually and never steals focus.
  useLayoutEffect(() => {
    const result = preview.current
    if (!selection?.reveal || !result) return
    result.focus({ preventScroll: true })
    // Keep the preview below the sticky header. On a narrow screen a
    // centered jump would leave the previous navigation row half-covered.
    result.scrollIntoView({
      block: window.matchMedia("(max-width: 840px)").matches ? "start" : "center",
      behavior: "instant",
    })
  }, [selection])
  function add(feature = missing[0]?.id ?? core[0]?.id ?? "") {
    const value = newExample(feature)
    focusRow(value.id)
    write({ kind: "addCase", value })
    focus(value.id)
  }
  return (
    <>
      <p className="cs-sub">先写输入与预期，再动手实现。下方按填写内容展示调用过程，不执行代码。</p>
      <p className="cs-coverage" role="status">
        {covered} / {core.length} 项首版功能写有完整用例
      </p>
      {missing.map((f) => (
        <button key={f.id} className="text-link cs-missing" onClick={() => add(f.id)}>
          为「{f.name || "未命名功能"}」补用例
          <Plus size={15} />
        </button>
      ))}
      {selected && (
        <section
          className="cs-trial"
          id="cs-call"
          aria-labelledby="cs-call-heading"
          aria-describedby="cs-call-body"
          tabIndex={-1}
          ref={preview}
        >
          <h4 id="cs-call-heading">
            用例 {b.cases.findIndex((c) => c.id === selected.id) + 1} · {caseKinds[selected.kind]}
            调用预览
          </h4>
          <div id="cs-call-body">
            <Trace
              input={selected.input}
              module={core.find((f) => f.id === selected.feature)?.module ?? ""}
              expected={selected.expected}
            />
            <p className="cs-hint">
              {dataUses(b, selected.feature) || "请在“数据与接口”里标明模块的读写关系。"}
            </p>
          </div>
        </section>
      )}
      {b.cases.map((c, i) => {
        const patch = (patch: Partial<Omit<TestExample, "id">>) =>
          write({ kind: "cases", id: c.id, patch })
        const hints = tips.tests[c.kind === "normal" ? 0 : 1]
        const f = b.features.find((f) => f.id === c.feature)
        return (
          <Entry key={c.id} group="cases" title="用例" id={c.id} index={i} write={write}>
            <div className="cs-pair">
              <label className="cs-field">
                关联功能
                <select
                  data-link="feature"
                  value={c.feature}
                  onChange={(e) => patch({ feature: e.target.value })}
                >
                  <option value="">未关联</option>
                  {b.features.map((t, j) => (
                    <option value={t.id} key={t.id}>
                      {j + 1} · {t.name || "未命名功能"}（{priorities[t.priority]}）
                    </option>
                  ))}
                </select>
              </label>
              <label className="cs-field">
                用例类型
                <select
                  value={c.kind}
                  onChange={(e) => patch({ kind: e.target.value as TestExample["kind"] })}
                >
                  {Object.entries(caseKinds).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="cs-pair">
              <Field
                label="输入与前置条件"
                value={c.input}
                set={(input) => {
                  focus(c.id)
                  patch({ input })
                }}
                hint={hints[0]}
              />
              <Field
                label="预期结果"
                value={c.expected}
                set={(expected) => {
                  focus(c.id)
                  patch({ expected })
                }}
                hint={hints[1]}
              />
            </div>
            {f?.priority === "first" ? (
              <button
                className="text-link"
                aria-controls="cs-call"
                aria-label={"查看这次调用，用例 " + (i + 1)}
                onClick={() => focus(c.id, true)}
              >
                查看这次调用
                <ArrowRight size={15} />
              </button>
            ) : (
              <p className="cs-hint">该用例暂不计入首版范围。</p>
            )}
          </Entry>
        )
      })}
      <button className="btn secondary cs-add" onClick={() => add()}>
        <Plus size={16} />
        添加用例
      </button>
    </>
  )
}

function WeekPlanner({
  b,
  write,
  focus,
  choose,
}: Sheet & { focus: string; choose: (id: string) => void }) {
  const options = firstFeatures(b)
  const [checked, pick] = useState<string[]>([])
  const suggestions = proposedWeek(b, focus).map((proposal, i) => {
    const saved = b.week[i]
    const token = JSON.stringify([saved, proposal])
    const current = saved && saved.action === proposal.action && saved.proof === proposal.proof
    return { proposal, saved, token, current }
  })
  const selected = suggestions.filter(
    (s) => checked.includes(s.token) && !s.saved?.done && !s.current,
  )
  function apply() {
    const changes = selected.map(({ proposal, saved }): Replacement => ({
      ...proposal,
      id: saved?.id ?? crypto.randomUUID(),
      before: saved ? { action: saved.action, proof: saved.proof, done: saved.done } : undefined,
    }))
    if (changes.length) write({ kind: "reschedule", changes })
    pick([])
  }
  return (
    <details className="cs-more cs-arrange">
      <summary>
        按首版功能调整任务
        <ChevronDown size={16} />
      </summary>
      {options.length ? (
        <>
          <p className="tip">
            根据你选的功能、数据和测试安排。对照后勾选要采用的建议，已完成的任务保持原样。
          </p>
          <label className="cs-field">
            这周先实现哪项功能？
            <select
              value={focus}
              onChange={(e) => {
                choose(e.target.value)
                pick([])
              }}
            >
              {options.map((f, i) => (
                <option value={f.id} key={f.id}>
                  {f.name.trim() || "未命名功能 " + (i + 1)}
                </option>
              ))}
            </select>
          </label>
          {suggestions.map(({ proposal, saved, current, token }, i) => (
            <div className="cs-proposal" key={i}>
              {saved?.done || current ? (
                <p className="cs-hint">
                  任务 {i + 1} {saved?.done ? "已完成，保留原记录" : "已采用此建议"}。
                </p>
              ) : (
                <>
                  <label className="cs-tick">
                    <input
                      type="checkbox"
                      checked={checked.includes(token)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...checked, token]
                            : checked.filter((t) => t !== token),
                        )
                      }
                    />
                    {saved ? "调整任务 " + (i + 1) : "追加第 " + (i + 1) + " 条建议"}
                  </label>
                  {saved && (saved.action || saved.proof) && (
                    <p className="tip">
                      原安排　{saved.action}　{saved.proof}
                    </p>
                  )}
                  <p>
                    <strong>建议　</strong>
                    {proposal.action}
                  </p>
                  <p className="tip">交付　{proposal.proof}</p>
                </>
              )}
            </div>
          ))}
          <button className="btn secondary" disabled={!selected.length} onClick={apply}>
            采用所选建议（{selected.length}）
          </button>
        </>
      ) : (
        <p>先在“功能与模块”中选一项首版功能，再回来调整。</p>
      )}
    </details>
  )
}

export function WeekFields({ b, write }: Sheet) {
  const focusRow = useRowFocus()
  const [target, choose] = useState("")
  const core = firstFeatures(b)
  const focus = core.some((t) => t.id === target) ? target : (core[0]?.id ?? "")
  const suggestions = proposedWeek(b, focus)
  const next = b.week.find((t) => !t.done)
  return (
    <>
      <p className="cs-sub">
        用第一个能展示的结果安排这一周。完成一项再勾选。修改任务或交付物会重新打开这一项。
      </p>
      <p className="cs-notice" role="status">
        {!b.week.length ? (
          "添加一项今天可以完成的任务。"
        ) : !next ? (
          "首周任务已勾完。整理要请导师判断的问题。"
        ) : (
          <>
            <strong>先做这一件　</strong>
            {next.action.trim() || suggestions[b.week.indexOf(next)]?.action || "写明下一项操作。"}
          </>
        )}
      </p>
      <WeekPlanner b={b} write={write} focus={focus} choose={choose} />
      {b.week.map((t, i) => {
        const sample = suggestions[i]
        return (
          <Entry key={t.id} group="week" title="任务" id={t.id} index={i} write={write}>
            {sample && !t.action && !t.proof && (
              <button
                className="text-link"
                onClick={() =>
                  write({
                    kind: "reschedule",
                    changes: [
                      {
                        id: t.id,
                        before: { action: t.action, proof: t.proof, done: t.done },
                        ...sample,
                      },
                    ],
                  })
                }
              >
                填入这条建议再改
                <ArrowRight size={15} />
              </button>
            )}
            <Field
              label="具体操作"
              value={t.action}
              set={(action) => write({ kind: "week", id: t.id, patch: { action } })}
              hint={sample?.action ?? "把下一步拆到一次能完成"}
            />
            <Field
              label="要留下的材料"
              value={t.proof}
              set={(proof) => write({ kind: "week", id: t.id, patch: { proof } })}
              hint={sample?.proof ?? "例如，一张手算和实测的对照表"}
            />
            <label className="cs-tick">
              <input
                type="checkbox"
                checked={t.done}
                disabled={!t.action.trim() || !t.proof.trim()}
                onChange={(e) =>
                  write({
                    kind: "check",
                    id: t.id,
                    action: t.action,
                    proof: t.proof,
                    done: e.target.checked,
                  })
                }
              />
              我已完成任务 {i + 1} 并留下材料
            </label>
          </Entry>
        )
      })}
      <button
        className="btn secondary cs-add"
        onClick={() => {
          const value = newTask()
          focusRow(value.id)
          write({ kind: "addTask", value })
        }}
      >
        <Plus size={16} />
        添加任务
      </button>
      <h4>准备和导师讨论</h4>
      <Field
        label="想请导师确认"
        value={b.overview.ask}
        set={(ask) => write({ kind: "overview", patch: { ask } })}
        hint="哪项选择会影响能否按时做完？"
      />
      <Field
        label="AI 使用说明"
        value={b.overview.aiUse}
        set={(aiUse) => write({ kind: "overview", patch: { aiUse } })}
        hint="按实际情况填写。未用可写“未使用”。"
      />
    </>
  )
}
