"use client"

import { useRef, useState } from "react"
import { ArrowRight, ArrowLeft, Trash2, Check } from "lucide-react"
import { Dialog, External } from "./common"
import { ExportButton } from "./export"
import { usePortal } from "./portal"
import { originalLabel, type Direction } from "@/lib/model"
import type { Project } from "@/lib/projects"
import { outcomes, reportFor, type Trial, type TrialEdit, type Notebook } from "@/lib/notebook"
import { guideFor, compareCheck, nextCheck } from "@/lib/review"
import {
  compareTrials,
  fieldLimits,
  reportFields,
  reportLabels,
  checkReport,
  sameReport,
  cleanLine,
  emptyReport,
  prepareDebrief,
  type Report,
  type ReportField,
} from "@/lib/debrief"
import { creditFor } from "@/lib/services"

type Comparison = ReturnType<typeof compareTrials>
type Guide = ReturnType<typeof guideFor>
const rowsToCompare = [
  ["material", "试做材料"],
  ["expectation", "我的预期"],
  ["result", "实际观察"],
  ["outcome", "我的判断"],
  ["next", "下次改动"],
] as const
function value(t: Trial, field: (typeof rowsToCompare)[number][0]) {
  return field === "outcome" ? (t.outcome ? outcomes[t.outcome] : "") : t[field].trim()
}

export function TrialComparison({
  rows,
  comparison,
  guide,
  direction,
  focus,
  setPair,
  write,
  prepare,
  continueTrial,
  book,
}: {
  rows: Trial[]
  comparison: Comparison
  guide: Guide
  direction?: Direction
  focus: 0 | 1
  setPair: (a: Trial, b: Trial) => void
  write: (id: string) => void
  prepare: () => void
  continueTrial?: (task?: string) => void
  book?: Notebook
}) {
  const { pair, first, second } = comparison
  const draft = reportFor(book, pair)
  const hint = direction && compareCheck(direction, focus, first, second)
  const handle = [first, second].find((row) => !row.material.trim() || !row.result.trim()) ?? second
  return (
    <>
      <p className="plan-help">按记录编号从早到晚对照。换一组记录，复盘草稿也分开保存。</p>
      <div className="pair-controls">
        {[first, second].map((t, i) => {
          const fixed = i === 0 ? second : first
          return (
            <div key={i}>
              <span>{i === 0 ? "先看" : "再看"}</span>
              <select
                value={t.id}
                aria-label={i === 0 ? "第一条对照记录" : "第二条对照记录"}
                onChange={(e) =>
                  setPair(
                    fixed,
                    rows.find((r) => r.id === e.target.value)!,
                  )
                }
              >
                {rows.map((option) => (
                  <option key={option.id} value={option.id} disabled={option === fixed}>
                    第 {option.no} 次
                  </option>
                ))}
              </select>
              <button
                className="text-link"
                aria-label={"修改记录，第 " + t.no + " 次"}
                onClick={() => write(t.id)}
              >
                修改记录
              </button>
            </div>
          )
        })}
      </div>
      <table className="trial-table">
        <caption className="sr-only">
          第 {pair[0]} 次与第 {pair[1]} 次试做对照
        </caption>
        <thead>
          <tr>
            <th scope="col">对照项</th>
            <th scope="col">第 {pair[0]} 次</th>
            <th scope="col">第 {pair[1]} 次</th>
          </tr>
        </thead>
        <tbody>
          {rowsToCompare.map(([k, label]) => {
            const a = value(first, k),
              b = value(second, k)
            const same = k === "material" && !!a && cleanLine(a) === cleanLine(b)
            return (
              <tr key={k}>
                <th scope="row">
                  {label}
                  {same && <small>记录相同</small>}
                </th>
                {[a, b].map((s, i) => (
                  <td key={i}>{s || <span>未填写</span>}</td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {hint && (
        <div role="status" className="pair-tip">
          <strong>{hint.title}</strong>
          <p>{hint.task}</p>
          {second.next.trim() && <p>你写的下一步　{second.next}</p>}
          {continueTrial &&
            (!second.next && hint.task.length <= 180 ? (
              <button className="text-link adopt-step" onClick={() => continueTrial(hint.task)}>
                把建议写入第 {second.no} 次的下一步
                <ArrowRight size={15} />
              </button>
            ) : (
              second.next.trim() && (
                <button className="text-link adopt-step" onClick={() => continueTrial()}>
                  按计划再记一次
                  <ArrowRight size={15} />
                </button>
              )
            ))}
        </div>
      )}
      {!guide && draft && (
        <div className="review-preview">
          <h4>已存的复盘草稿</h4>
          <dl>
            {reportFields.map((k) => (
              <div key={k}>
                <dt>{reportLabels(pair)[k]}</dt>
                <dd>{draft[k] || "未填写"}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {guide && (
        <div className="actions">
          <button className="btn primary" onClick={prepare}>
            {draft ? "继续编辑复盘单" : "整理一页复盘单"}
            <ArrowRight size={16} />
          </button>
          <button className="text-link" onClick={() => write(handle.id)}>
            补充第 {handle.no} 次记录
          </button>
        </div>
      )}
      {book?.reports && book.reports.length > 0 && (
        <div className="saved-reports">
          <span>已存草稿</span>
          {book.reports.map(({ pair: [a, b] }) => (
            <button
              key={a + "-" + b}
              className="text-link"
              aria-current={a === pair[0] && b === pair[1] ? true : undefined}
              onClick={() => {
                setPair(
                  rows.find((r) => r.no === a)!,
                  rows.find((r) => r.no === b)!,
                )
                focusTop()
              }}
            >
              第 {a} 次和第 {b} 次
            </button>
          ))}
        </div>
      )}
    </>
  )
}

function focusTop() {
  requestAnimationFrame(() => {
    const h = document.getElementById("book-heading")
    h?.focus({ preventScroll: true })
    h?.scrollIntoView({ block: "start" })
  })
}

export function ReviewSheet({
  project,
  d,
  comparison,
  book,
  edit,
  back,
}: {
  project: Project
  d: Direction
  comparison: Comparison
  book?: Notebook
  edit: (e: TrialEdit) => void
  back: () => void
}) {
  const { catalog, storage } = usePortal()
  const { pair, first, second } = comparison
  const guide = guideFor(d, project.decision.focus)!
  const [preview, show] = useState<Report>()
  const [deleting, confirm] = useState<Report>()
  const [error, warn] = useState("")
  const alert = useRef<HTMLParagraphElement>(null)
  const [checked, acknowledge] = useState(false)
  const draft = reportFor(book, pair)
  const report = draft ?? emptyReport()
  const labels = reportLabels(pair)
  const tips: Report = {
    change: "说明哪个条件变了，哪些条件保持不变。",
    before: "第 " + pair[0] + " 次用什么材料，实际发生了什么？",
    after: "第 " + pair[1] + " 次看到了什么变化？",
    limit: "哪些情况还没试过？结论只适用于什么范围？",
    next: "下次只改变一项，准备留下什么证据？",
    ask: "请导师帮忙决定的一个具体问题。",
  }
  const suggestion = compareCheck(d, project.decision.focus, first, second)
  const advice = second.outcome && nextCheck(d, project.decision.focus, second.outcome)
  const choices: Partial<Record<ReportField, string>> = {
    before: first.result,
    after: second.result,
    limit: guide.limit,
    next: second.next.trim() || suggestion?.task,
    ask: advice ? advice.ask : guide.ask,
  }
  const previewing = preview && sameReport(report, preview)
  if (preview && !previewing) show(undefined)
  const draftChanged = deleting && !sameReport(draft, deleting)
  function set(field: ReportField, value: string) {
    warn("")
    show(undefined)
    edit({ kind: "report", pair, field, value })
  }
  function review() {
    const message = checkReport(pair, report)
    if (message) {
      warn(message)
      requestAnimationFrame(() => alert.current?.focus())
      return
    }
    show({ ...report })
    acknowledge(false)
    focusTop()
  }
  const data = prepareDebrief(project, pair, report)
  if (previewing)
    return (
      <div className="review-preview">
        <p className="plan-help">导出前核对。文件只留在你的设备，由你自行交给导师。</p>
        <h4>
          {project.decision.subject} · {project.choice}
        </h4>
        <p>{guide.question}</p>
        <dl>
          {reportFields.map((k) => (
            <div key={k}>
              <dt>{labels[k]}</dt>
              <dd>{cleanLine(report[k])}</dd>
            </div>
          ))}
        </dl>
        <div className="review-sources">
          <strong>随单附上原作出处</strong>
          {d.workIds.map((id) => {
            const w = catalog.works.find((work) => work.id === id)!
            return (
              <External key={id} href={w.url}>
                {originalLabel(w)}《{w.original}》
              </External>
            )
          })}
          {project.aided && <p>本方案会标明{creditFor(project.aided)}辅助。</p>}
        </div>
        <label className="task-check">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => acknowledge(e.target.checked)}
          />
          我已核对观察和出处，可以分享以上内容
        </label>
        <div className="actions">
          <button
            className="btn secondary"
            onClick={() => {
              show(undefined)
              focusTop()
            }}
          >
            继续修改
          </button>
          <ExportButton
            key={String(checked) + String(project.aided)}
            debrief={data}
            confirmed={checked}
          />
        </div>
        <button className="text-link review-back" onClick={back}>
          <ArrowLeft size={15} />
          返回两次对照
        </button>
      </div>
    )
  return (
    <>
      <p className="plan-help">
        第 {pair[0]} 次和第 {pair[1]} 次 ·{" "}
        {storage === "local" ? "摘要自动保存在本机" : "摘要仅暂存"}
        。只把愿意分享的内容写进下面六栏。请移除姓名、联系方式和未公开资料。
      </p>
      {preview && (
        <p role="alert" className="form-error">
          草稿在另一页面有改动，请重新核对。
        </p>
      )}
      <button className="text-link review-back" onClick={back}>
        <ArrowLeft size={15} />
        返回两次对照
      </button>
      <div className="report-fields">
        {reportFields.map((k) => {
          const reference = choices[k]?.trim()
          const canUse = reference && reference.length <= fieldLimits[k] && !report[k].length
          const useNote = k === "before" || k === "after" || (k === "next" && !!second.next.trim())
          return (
            <div key={k} className="report-line">
              <label className="plan-field">
                <span>
                  {labels[k]}{" "}
                  <small>
                    {report[k].length} / {fieldLimits[k]}
                  </small>
                </span>
                <textarea
                  rows={2}
                  id={"debrief-" + k}
                  aria-label={labels[k]}
                  maxLength={fieldLimits[k]}
                  placeholder={tips[k]}
                  value={report[k]}
                  onChange={(e) => set(k, e.target.value)}
                />
              </label>
              {reference && (
                <div className="report-reference">
                  <p>
                    {useNote ? "个人笔记" : "编辑提示"}　{reference}
                  </p>
                  {canUse ? (
                    <button
                      className="text-link"
                      aria-label={"采用这句，" + labels[k]}
                      onClick={() => {
                        set(k, reference)
                        document.getElementById("debrief-" + k)?.focus()
                      }}
                    >
                      采用这句
                    </button>
                  ) : report[k] === reference ? (
                    <span>
                      <Check size={14} />
                      已采用
                    </span>
                  ) : (
                    reference.length > fieldLimits[k] && <span>请自行精简</span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {error && (
        <p ref={alert} role="alert" className="form-error" tabIndex={-1}>
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn primary" onClick={review}>
          预览复盘单
          <ArrowRight size={16} />
        </button>
        {draft && (
          <button className="text-link erase" onClick={() => confirm(draft)}>
            <Trash2 size={15} />
            清除这张草稿
          </button>
        )}
      </div>
      {deleting && (
        <Dialog
          title="清除这张草稿？"
          styleName="search-panel confirm-panel"
          onClose={() => confirm(undefined)}
        >
          <p>
            只清除第 {pair[0]} 次和第 {pair[1]}
            次之间的复盘摘要。试做记录、导师反馈和其他草稿会保留。
          </p>
          {draftChanged && (
            <p role="alert" className="form-error">
              草稿已在另一页更改，请取消后重新核对。
            </p>
          )}
          <div className="actions">
            <button className="btn secondary" onClick={() => confirm(undefined)}>
              取消
            </button>
            <button
              className="btn danger"
              disabled={!!draftChanged}
              onClick={() => {
                edit({ kind: "eraseReport", pair, before: deleting })
                warn("")
                confirm(undefined)
                focusTop()
              }}
            >
              确认清除摘要
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
