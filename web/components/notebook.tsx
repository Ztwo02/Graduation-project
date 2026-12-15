"use client"

import { useState, type ReactNode } from "react"
import { Plus, ArrowRight, Columns2, ChevronDown, Trash2, ArrowLeft, Check } from "lucide-react"
import { Dialog } from "./common"
import { usePortal } from "./portal"
import { entryNames, type Project } from "@/lib/projects"
import { guideFor, nextCheck } from "@/lib/review"
import {
  trialsFor,
  trialFields,
  removalFor,
  matchesRemoval,
  pendingTasks,
  outcomes,
  outcomeSchema,
  type Trial,
  type TrialEdit,
  type TrialField,
} from "@/lib/notebook"
import { compareTrials, pairKey } from "@/lib/debrief"
import type { Direction } from "@/lib/model"
import { ReviewCoach } from "./review-coach"
import { ReviewSheet, TrialComparison } from "./review-sheet"

function jump(id: string, block: ScrollLogicalPosition = "start") {
  requestAnimationFrame(() => {
    const node = document.getElementById(id)
    node?.focus({ preventScroll: true })
    node?.scrollIntoView({ block })
  })
}

type View = "write" | "compare" | "report"
export function useTrialBook(project: Project) {
  const { shelf, change } = usePortal()
  const book = shelf.notebooks[project.key]
  const rows = trialsFor(project, book)
  const [selected, choose] = useState(book?.recent ?? "first")
  const [other, setOther] = useState<string>()
  const [view, move] = useState<View>("write")
  const row = rows.find((t) => t.id === selected) ?? rows.at(-1)!
  const partner = rows.find((t) => t.id === other && t !== row) ?? rows.findLast((t) => t !== row)
  // Pin both ids while comparing. A second tab may add or erase a row.
  const invalid = row.id !== selected || (view !== "write" && partner?.id !== other)
  function edit(edit: TrialEdit) {
    change({ type: "trial", key: project.key, edit })
  }
  function open(stage: View, id = row.id, focus = "book-heading") {
    move(stage)
    choose(id)
    setOther(stage === "write" ? undefined : partner?.id)
    jump(focus, focus === "trial-material" ? "center" : "start")
  }
  function start() {
    open("write", row.id, "trial-material")
  }
  function append() {
    const id = crypto.randomUUID()
    edit({ kind: "append", id })
    open("write", id)
  }
  function setPair(a: Trial, b: Trial) {
    choose(b.id)
    setOther(a.id)
  }
  return {
    rows,
    row,
    book,
    partner,
    setPair,
    select: choose,
    edit,
    open,
    start,
    append,
    invalid,
    view: partner ? view : "write",
  }
}
type Controller = ReturnType<typeof useTrialBook>

export function TrialLinks({ state }: { state: Controller }) {
  const { row, partner, rows, open } = state
  const tasks = pendingTasks(rows)
  return (
    <>
      <div className="actions trial-shortcuts">
        <button className="btn primary" onClick={() => open("write")}>
          记录第 {row.no} 次试做
          <ArrowRight size={16} />
        </button>
        {partner && (
          <button className="text-link" onClick={() => open("compare")}>
            <Columns2 size={16} />
            对照两次试做
          </button>
        )}
      </div>
      {tasks.length > 0 && (
        <div className="pending-tasks">
          <strong>和导师约好的下一步</strong>
          {tasks.map((t) => (
            <button
              key={t.id}
              className="text-link"
              onClick={() => open("write", t.id, "mentor-task")}
            >
              第 {t.no} 次 · {t.assignment}
              <ArrowRight size={15} />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

const names = {
  ...entryNames,
  expectation: "原先预期什么",
  feedback: "导师的意见",
  assignment: "约好下次交什么",
}
const hints = {
  material: "例如一张自己画的草图、五条模拟记录",
  expectation: "动手前先写下判断。没想过就留空。",
  result: "还没做就先留空。只记录亲自观察到的情况。",
  next: "下一次只改变哪一项？",
  feedback: "只记意见要点，不填导师姓名或联系方式。",
  assignment: "写下具体动作和要带的材料，方案顶部会提醒你。",
}
function TrialInput({ state, field }: { state: Controller; field: TrialField }) {
  const { row, edit } = state
  return (
    <label className="plan-field">
      <span>{names[field]}</span>
      <textarea
        maxLength={180}
        rows={2}
        value={row[field]}
        aria-label={names[field]}
        id={field === "material" ? "trial-material" : field === "next" ? "trial-next" : undefined}
        placeholder={hints[field]}
        onChange={(e) => edit({ kind: "write", id: row.id, field, value: e.target.value })}
      />
      {row[field].length >= 150 && <small>{row[field].length} / 180</small>}
    </label>
  )
}

function TrialGuidance({
  state,
  direction,
  project,
}: {
  state: Controller
  direction: Direction
  project: Project
}) {
  const { row, edit } = state
  const focus = project.decision.focus
  const guide = guideFor(direction, focus)
  if (!guide) return null
  const hint = row.outcome && nextCheck(direction, focus, row.outcome)
  return (
    <>
      <fieldset className="trial-outcome">
        <legend>
          这次试得怎么样？<span>自己判断，随时可改</span>
        </legend>
        <div className="options">
          {outcomeSchema.options.map((value) => (
            <button
              type="button"
              key={value}
              className="choice"
              aria-pressed={value === row.outcome}
              onClick={() =>
                edit({ kind: "judge", id: row.id, value: value === row.outcome ? "" : value })
              }
            >
              {value === row.outcome && <Check size={15} />}
              {outcomes[value]}
            </button>
          ))}
        </div>
      </fieldset>
      <div role="status" aria-atomic="true">
        {hint && (
          <div className="trial-tip">
            <h4>{hint.title}</h4>
            <p>{hint.task}</p>
            <p>
              <strong>留下</strong>　{hint.proof}
            </p>
            <p>
              <strong>注意</strong>　{guide.limit}
            </p>
            <p>
              <strong>可以问导师</strong>　{hint.ask}
            </p>
            {!row.next && hint.task.length <= 180 && (
              <button
                type="button"
                className="text-link adopt-step"
                onClick={() => {
                  edit({ kind: "suggest", id: row.id, task: hint.task })
                  jump("trial-next", "center")
                }}
              >
                把建议写入「准备怎么改」
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        )}
      </div>
      {row.outcome && (
        <ReviewCoach
          key={row.id + row.outcome}
          focus={focus}
          projectKey={project.key}
          direction={direction}
          outcome={row.outcome}
        />
      )}
    </>
  )
}

function MentorTask({ state }: { state: Controller }) {
  const { row, edit } = state
  return (
    <details
      className="plan-detail mentor-task"
      key={row.id}
      open={!!row.feedback || !!row.assignment}
    >
      <summary id="mentor-task">
        和导师聊过了，记下反馈
        <ChevronDown size={16} />
      </summary>
      <div>
        <p className="plan-help">
          这部分只留在本机。下一步会显示在行动方案顶部，勾选完成后收起提醒。
        </p>
        <TrialInput field="feedback" state={state} />
        <TrialInput field="assignment" state={state} />
        {!!row.assignment.trim() && (
          <label className="task-check">
            <input
              type="checkbox"
              checked={row.done}
              onChange={(e) =>
                edit({
                  kind: "check",
                  id: row.id,
                  assignment: row.assignment,
                  on: e.target.checked,
                })
              }
            />
            已完成这项待办
          </label>
        )}
      </div>
    </details>
  )
}

function EraseTrial({ state }: { state: Controller }) {
  const { row, edit, book, open, rows } = state
  const [snapshot, set] = useState<ReturnType<typeof removalFor>>()
  const changed = snapshot && !matchesRemoval(book, row, snapshot)
  const related = book?.reports.filter((r) => r.pair.includes(row.no)).length ?? 0
  if (row.id === "first" && !row.outcome && !trialFields.some((k) => row[k]) && !related)
    return null
  const title = row.id === "first" ? "清空首条记录" : "删除这次记录"
  return (
    <>
      <button className="text-link erase" onClick={() => set(removalFor(book, row))}>
        <Trash2 size={15} />
        {title}
      </button>
      {snapshot && (
        <Dialog
          title={title + "？"}
          styleName="search-panel confirm-panel"
          onClose={() => set(undefined)}
        >
          <p>
            将清除第 {row.no} 次试做的笔记、反馈和待办
            {related ? "，以及引用它的 " + related + " 张复盘草稿" : ""}。其他记录和周进度会保留。
          </p>
          {changed && (
            <p role="alert" className="form-error">
              记录或关联的复盘草稿已被另一页修改，请取消后重新核对。
            </p>
          )}
          <div className="actions">
            <button className="btn secondary" onClick={() => set(undefined)}>
              取消
            </button>
            <button
              className="btn danger"
              disabled={!!changed}
              onClick={() => {
                edit(snapshot)
                set(undefined)
                open("write", row.id === "first" ? "first" : rows.findLast((t) => t !== row)!.id)
              }}
            >
              确认清除记录
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

export function TrialBook({
  project,
  state,
  direction,
  children,
}: {
  project: Project
  state: Controller
  direction?: Direction
  children?: ReactNode
}) {
  const { row, rows, view, partner, book, open, append, select, setPair, edit } = state
  const { storage } = usePortal()
  if (state.invalid)
    return (
      <section className="evidence trial-book" aria-labelledby="book-heading">
        <h3 id="book-heading" tabIndex={-1}>
          我的试做记录
        </h3>
        <p role="alert" className="plan-help">
          选中的记录已在另一页删除，请重新选择要对照的两次试做。
        </p>
        <button className="btn secondary" onClick={() => open("write")}>
          查看现有记录
        </button>
      </section>
    )
  const comparison = partner && view !== "write" ? compareTrials(partner, row) : undefined
  const guide = direction && guideFor(direction, project.decision.focus)
  return (
    <section className="evidence trial-book" aria-labelledby="book-heading">
      <div className="trial-head">
        <h3 id="book-heading" tabIndex={-1}>
          {comparison ? (view === "report" ? "整理一页复盘单" : "对照两次试做") : "我的试做记录"}
        </h3>
        {comparison ? (
          <button className="text-link" onClick={() => open("write")}>
            <ArrowLeft size={15} />
            回到记录
          </button>
        ) : (
          <div className="trial-switch">
            {rows.length > 1 && (
              <select
                aria-label="切换试做记录"
                value={row.id}
                onChange={(e) => select(e.target.value)}
              >
                {rows.map((t) => (
                  <option value={t.id} key={t.id}>
                    第 {t.no} 次{t.outcome ? " · " + outcomes[t.outcome] : ""}
                  </option>
                ))}
              </select>
            )}
            {partner && (
              <button className="text-link" onClick={() => open("compare")}>
                <Columns2 size={16} />
                对照两次
              </button>
            )}
          </div>
        )}
      </div>
      {comparison ? (
        view === "report" && guide && direction ? (
          <ReviewSheet
            key={pairKey(comparison.pair) + String(project.aided)}
            project={project}
            comparison={comparison}
            book={book}
            edit={edit}
            d={direction}
            back={() => open("compare")}
          />
        ) : (
          <TrialComparison
            direction={direction}
            focus={project.decision.focus}
            rows={rows}
            comparison={comparison}
            guide={guide}
            setPair={setPair}
            write={(id) => open("write", id)}
            prepare={() => open("report")}
            continueTrial={
              direction && comparison.second === rows.at(-1)
                ? (task) => {
                    if (!task) append()
                    else edit({ kind: "suggest", id: comparison.second.id, task })
                  }
                : undefined
            }
            book={book}
          />
        )
      ) : (
        <>
          <p className="plan-help">
            {storage === "local" ? "自动保存在本机。" : "仅临时保存。"}记录不会发送给
            AI。整理复盘单时，由你选择带上哪些内容。
          </p>
          {guide && (
            <p className="trial-keep">
              <strong>第 {row.no} 次</strong>　先固定这些条件，再试着只改一项。
              <span>{guide.keep}</span>
            </p>
          )}
          {partner && row.no > 1 && <Previous previous={rows.findLast((t) => t.no < row.no)!} />}
          <div className="trial-form">
            <TrialInput field="material" state={state} />
            <TrialInput field="expectation" state={state} />
          </div>
          <TrialInput field="result" state={state} />
          {direction && <TrialGuidance state={state} project={project} direction={direction} />}
          <TrialInput field="next" state={state} />
          <div className="actions trial-nav">
            {partner && (
              <button className="btn primary" onClick={() => open("compare")}>
                {guide ? "对照并整理复盘单" : "对照我的记录"}
                <ArrowRight size={16} />
              </button>
            )}
            {direction && (
              <button className={"btn " + (partner ? "secondary" : "primary")} onClick={append}>
                <Plus size={16} />
                再记一次
              </button>
            )}
            <EraseTrial state={state} key={row.id} />
          </div>
          {!partner && direction && (
            <p className="plan-help">
              点「再记一次」保留本次记录。两次试做后可对照差异、整理一页复盘单。
            </p>
          )}
          <MentorTask state={state} />
          {children}
        </>
      )}
    </section>
  )
}
function Previous({ previous }: { previous: Trial }) {
  const plan = previous.assignment.trim() && !previous.done ? previous.assignment : previous.next
  if (!plan.trim()) return null
  return (
    <p className="plan-help">
      第 {previous.no} 次留下的计划　{plan}
    </p>
  )
}
