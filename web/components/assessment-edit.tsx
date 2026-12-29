"use client"
import { useLayoutEffect, useRef, useState } from "react"
import { ArrowRight, ChevronDown, Undo2, Check, Pencil } from "lucide-react"
import { caseKinds, type Blueprint } from "@/lib/blueprint"
import {
  fieldLimit,
  fieldValue,
  maxEdits,
  patchDesign,
  sameField,
  type AcceptedEdit,
  type ReviewPatch,
  type ReviewRecord,
  type ReviewTarget,
} from "@/lib/design-changes"
import { serviceNames } from "@/lib/services"
import { excerpts, reviewChapters, type ReviewChapter } from "@/lib/design-excerpts"
import { clip, type Finding } from "@/lib/design-feedback"
import { Field } from "./cs-fields"

export type Jump = (part: ReviewChapter, locate?: (root: HTMLElement) => HTMLElement | null) => void

// Resolve only trusted field labels inside the row that was reviewed.
// Neither an AI label nor a student's words ever form a selector.
function locate(root: HTMLElement, item: Finding) {
  const patch = item.patch
  const t = patch?.kind === "text" ? patch.target : undefined
  const id = t && t.group !== "overview" ? t.id : patch?.kind === "defer" ? patch.id : item.row
  const within = id
    ? document.getElementById("row-" + id)
    : root.querySelector<HTMLElement>(".cs-edit-body")
  if (!within || !root.contains(within)) return null
  if (t) {
    const names: Record<ReviewTarget["field"], string> = {
      title: "暂定题目",
      audience: "使用对象与场景",
      goal: "核心问题",
      difference: "我的改法",
      stack: "技术栈",
      reason: "取舍理由",
      contract: "接口或函数的输入与输出",
      failure: "异常处理",
      name: t.group === "entities" ? "数据名称" : "功能名称",
      module: "负责模块",
      logic: "处理规则",
      deferral: "暂缓或舍弃的原因",
      fields: "字段与单位",
      constraint: "约束与关系",
      input: "输入与前置条件",
      expected: "预期结果",
      action: "具体操作",
      proof: "要留下的材料",
    }
    return within.querySelector<HTMLElement>('[aria-label="' + names[t.field] + '"]')
  }
  if (item.id.startsWith("access-"))
    return within.querySelector<HTMLElement>('[data-access="' + item.id.slice(7) + '"]')
  if (item.id.startsWith("unpaired-"))
    return within.querySelector<HTMLElement>('[data-link="feature"]')
  if (patch?.kind === "defer") return within.querySelector<HTMLElement>(".options button")
  if (!id) return within.querySelector<HTMLElement>(".cs-add")
  return within.querySelector<HTMLElement>("textarea,input,select")
}

function textOf(p: ReviewPatch, after: boolean) {
  if (p.kind === "example")
    return after ? p.value.input + " → " + p.value.expected : "未添加这条用例"
  if (p.kind === "defer")
    return after ? "以后再做 · " + p.after : "首版 · " + (p.name || "未命名功能")
  return after ? p.after : p.before || "尚未填写"
}
function changeLabel(b: Blueprint, p: ReviewPatch) {
  if (p.kind === "example") return "新增" + caseKinds[p.value.kind] + "用例"
  if (p.kind === "defer") return "暂缓" + (p.name || "未命名功能")
  return excerpts(b).find((r) => r.target && sameField(r.target, p.target))?.label ?? "原字段已变化"
}
export function canUndo(b: Blueprint, entry: AcceptedEdit) {
  return !!patchDesign(b, entry.patch, true)
}
export function EditHistory({
  b,
  record,
  undo,
  forget,
}: {
  b: Blueprint
  record: ReviewRecord
  undo: (entry: AcceptedEdit) => void
  forget: (ids: string[]) => void
}) {
  const [confirmation, set] = useState<string[]>()
  const entries = record.changes
  return (
    <section aria-label="已采纳修改" className="assessment-history">
      <p className="cs-sub">
        本机保留最近 {maxEdits} 条已采纳修改。撤回只还原这一处，后来手写的内容会保留。
      </p>
      {!entries.length ? (
        <p className="cs-notice">还没有已采纳的修改。可以先在本机检查里打开一条意见。</p>
      ) : (
        <>
          <ol>
            {entries.map((e) => (
              <li key={e.id}>
                <div className="assessment-between">
                  <h4>{changeLabel(b, e.patch)}</h4>
                  <span className="assessment-meta">
                    {e.source === "local" ? "本机检查" : serviceNames[e.source] + " 建议"}
                  </span>
                </div>
                <dl className="assessment-pair">
                  <div>
                    <dt>修改前</dt>
                    <dd>{textOf(e.patch, false)}</dd>
                  </div>
                  <div>
                    <dt>采纳时</dt>
                    <dd>{textOf(e.patch, true)}</dd>
                  </div>
                </dl>
                {canUndo(b, e) ? (
                  <button className="line-link" onClick={() => undo(e)}>
                    <Undo2 size={16} />
                    撤回这次修改
                  </button>
                ) : (
                  <p className="cs-hint">
                    当前内容或状态已变，无法直接撤回。可参考修改前的文字手动调整。
                  </p>
                )}
              </li>
            ))}
          </ol>
          {confirmation ? (
            <div className="assessment-confirm">
              <p>
                只移除这 {confirmation.length} 条历史。方案内容和已有的 AI
                使用标记都会保留，清除后无法通过这些记录撤回。
              </p>
              <div className="cs-actions">
                <button className="btn secondary" onClick={() => set(undefined)}>
                  保留记录
                </button>
                <button
                  className="btn danger"
                  onClick={() => {
                    forget(confirmation)
                    set(undefined)
                  }}
                >
                  确认清除修改记录
                </button>
              </div>
            </div>
          ) : (
            <button className="text-link erase" onClick={() => set(entries.map((e) => e.id))}>
              清除修改记录
            </button>
          )}
        </>
      )}
    </section>
  )
}
export type ReviewControls = {
  b: Blueprint
  go: Jump
  active: string
  toggle: (id: string) => void
  accept: (f: Finding, p: ReviewPatch) => void
  skip: (id: string) => void
}
function CompareEdit({
  b,
  initial,
  accept,
  cancel,
}: {
  b: Blueprint
  initial: ReviewPatch
  accept: (p: ReviewPatch) => void
  cancel: () => void
}) {
  const [draft, set] = useState(initial)
  const container = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = container.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: "nearest", behavior: "instant" })
  }, [])
  const possible = !!patchDesign(b, draft)
  const unchanged = draft.kind === "text" && draft.before.trim() === draft.after.trim()
  const incomplete =
    draft.kind === "example"
      ? !(draft.value.input.trim() && draft.value.expected.trim())
      : !draft.after.trim()
  const duplicate =
    draft.kind === "example" &&
    b.cases.some(
      (c) => c.feature === draft.value.feature && c.input.trim() === draft.value.input.trim(),
    )
  const mismatch = draft.kind === "text" && fieldValue(b, draft.target) !== draft.before
  return (
    <div
      ref={container}
      tabIndex={-1}
      role="region"
      aria-label="修改预览"
      className="assessment-edit"
    >
      {draft.kind === "example" ? (
        <>
          <strong>
            新增{caseKinds[draft.value.kind]}用例 ·{" "}
            {b.features.find((f) => f.id === draft.value.feature)?.name}
          </strong>
          <p className="cs-hint">原有用例保留。以下是计划中的输入与预期，请按自己的规则修改。</p>
          <div className="cs-pair">
            <Field
              label="新用例的输入"
              hint="写明初始状态和一次操作"
              value={draft.value.input}
              set={(input) => set({ ...draft, value: { ...draft.value, input } })}
            />
            <Field
              label="新用例的预期"
              hint="写出应看到的值或状态"
              value={draft.value.expected}
              set={(expected) => set({ ...draft, value: { ...draft.value, expected } })}
            />
          </div>
        </>
      ) : (
        <>
          <div className="assessment-original">
            <strong>{draft.kind === "defer" ? "当前范围" : "原文"}</strong>
            <p>{textOf(draft, false)}</p>
          </div>
          <Field
            label={draft.kind === "defer" ? "移到以后再做的理由" : "修改稿"}
            hint="按你的方案填写，采纳后只更新这一项"
            value={draft.after}
            limit={draft.kind === "text" ? fieldLimit(draft.target) : 320}
            set={(after) => set({ ...draft, after })}
          />
        </>
      )}
      {!possible && (
        <p className="cs-hint">
          {mismatch
            ? "原字段已变化，请先复查。"
            : incomplete
              ? "补齐修改内容后才能采纳。"
              : duplicate
                ? "这项功能已有相同输入，请改变一个条件。"
                : unchanged
                  ? "改动原文后才能采纳。"
                  : "方案已变化，请先复查。"}
        </p>
      )}
      <div className="cs-actions">
        <button className="btn primary" disabled={!possible} onClick={() => accept(draft)}>
          <Check size={16} />
          采纳这处修改
        </button>
        <button className="line-link" onClick={cancel}>
          取消修改
        </button>
      </div>
    </div>
  )
}

export function FindingItem({ item, controls }: { item: Finding; controls: ReviewControls }) {
  const { b, active, toggle, skip, go, accept } = controls
  const expanded = active === item.id
  const [editing, edit] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const excerpt = item.evidence || (item.patch?.kind === "text" ? item.patch.before : "")
  const restore = useRef(false)
  useLayoutEffect(() => {
    if (!expanded) edit(false)
    if (!editing && restore.current) {
      restore.current = false
      trigger.current?.focus()
    }
  }, [editing, expanded])
  function close() {
    restore.current = true
    edit(false)
  }
  const patch = item.patch
  const needsWords =
    (patch?.kind === "text" && (!patch.after || patch.after === patch.before)) ||
    (patch?.kind === "example" && !patch.value.input)
  return (
    <article className="assessment-entry">
      <h4>
        <button
          type="button"
          className="assessment-caption"
          aria-expanded={expanded}
          onClick={() => {
            edit(false)
            toggle(item.id)
          }}
        >
          <span>
            <span className="assessment-title">{item.problem}</span>
            <span className="assessment-meta">
              <span className={item.priority === "先改" ? "assessment-urgent" : undefined}>
                {item.priority}
              </span>
              {reviewChapters[item.part]} · {item.label}
            </span>
          </span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </h4>
      {expanded && (
        <div className="assessment-answer">
          {excerpt && (!editing || patch?.kind !== "text") && (
            <p className="assessment-quote">
              <span>依据</span>
              {clip(excerpt, 180)}
            </p>
          )}
          <dl className="assessment-notes">
            <div>
              <dt>为什么</dt>
              <dd>{item.why}</dd>
            </div>
            {(!editing || needsWords) && (
              <div>
                <dt>怎么改</dt>
                <dd>{item.action}</dd>
              </div>
            )}
            <div>
              <dt>怎么验证</dt>
              <dd>{item.check}</dd>
            </div>
          </dl>
          {editing && patch ? (
            <CompareEdit b={b} initial={patch} accept={(p) => accept(item, p)} cancel={close} />
          ) : (
            <div className="cs-actions">
              {patch && (
                <button ref={trigger} className="btn primary" onClick={() => edit(true)}>
                  <Pencil size={15} />
                  {needsWords ? "在这里修改" : "预览改法"}
                </button>
              )}
              <button
                className={patch ? "text-link" : "btn primary"}
                onClick={() => go(item.part, (root) => locate(root, item))}
              >
                去原处修改
                <ArrowRight size={14} />
              </button>
              <button className="line-link assessment-skip" onClick={() => skip(item.id)}>
                暂不处理
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
