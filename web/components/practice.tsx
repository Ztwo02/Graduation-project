"use client"
import { useMemo, useState, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight, ChevronDown, Trash2, Check, Download } from "lucide-react"
import { usePortal } from "./portal"
import { External, Dialog } from "./common"
import { Rehearsal } from "./rehearsal"
import { ExportButton } from "./export"
import { rehearsalFor, blankSheet } from "@/lib/rehearsals"
import { planLesson } from "@/lib/planner"
import { asProfile, unchanged, entryNames, type Project, type RecordLine } from "@/lib/projects"
import { assistance, formFields, type Draft } from "@/lib/shelf"
import { creditFor } from "@/lib/services"
import { pathHref, sourceEntry, originalLabel, primary } from "@/lib/model"

function Transfer({ id, proposal }: { id: string; proposal: Draft }) {
  const { shelf, change, setPlan, verify } = usePortal()
  const [opened, setOpen] = useState<Draft>()
  const [selected, check] = useState<(keyof Draft)[]>([])
  const [waiting, setWaiting] = useState(false)
  const router = useRouter()
  const before = shelf.drafts[id]
  const url = "/desk?tab=brief&direction=" + id
  const changed = opened && selected.some((k) => opened[k] !== before?.[k])
  async function useDraft() {
    setWaiting(true)
    try {
      if (!(await verify())) return
      if (opened) {
        if (changed || !selected.length) return
        change({ type: "apply", id, before: opened, value: proposal, fields: selected })
      } else if (!before) change({ type: "start", id, value: proposal })
      setPlan(undefined)
      setOpen(undefined)
      router.push(url)
    } finally {
      setWaiting(false)
    }
  }
  function preview() {
    check([])
    setOpen(before)
  }
  return (
    <>
      <div className="actions">
        {!before ? (
          <button disabled={waiting} className="btn secondary" onClick={useDraft}>
            带到讨论单
            <ArrowRight size={16} />
          </button>
        ) : (
          <>
            <button className="btn secondary" onClick={preview}>
              对照已有讨论单
            </button>
            <Link href={url} className="text-link">
              保留原稿，直接查看
            </Link>
          </>
        )}
      </div>
      {opened && (
        <Dialog title="选择要更新的内容" onClose={() => setOpen(undefined)} styleName="plan-diff">
          <p className="plan-help">只替换勾选的部分。没有列出的内容与现有讨论单相同。</p>
          <div className="draft-differences">
            {formFields.map(
              ({ key, label }) =>
                opened[key] !== proposal[key] && (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={selected.includes(key)}
                      onChange={(e) =>
                        check(
                          e.target.checked ? [...selected, key] : selected.filter((k) => k !== key),
                        )
                      }
                    />
                    <span>
                      <strong>{label}</strong>
                      <span>原稿　{opened[key] || "空白"}</span>
                      <span>方案　{proposal[key] || "空白"}</span>
                    </span>
                  </label>
                ),
            )}
          </div>
          {changed && (
            <p className="form-error" role="alert">
              另一页面已修改原稿。请关闭后重新核对。
            </p>
          )}
          <div className="actions">
            <button onClick={() => setOpen(undefined)} className="btn secondary">
              取消
            </button>
            <button
              className="btn primary"
              disabled={waiting || !selected.length || changed}
              onClick={useDraft}
            >
              更新 {selected.length} 项并查看
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

function BlankSheet({ project }: { project: Project }) {
  const { verify, say } = usePortal()
  const [checking, setChecking] = useState(false)
  const link = useRef<HTMLAnchorElement>(null)
  const example = rehearsalFor(project.choice)
  const csv = blankSheet(project.choice)
  if (!example || !csv) return null
  return (
    <div className="plan-sheet">
      <p>要连续记录多次，可以按这些栏目做一张表。</p>
      <p className="plan-help">{example.columns.join(" · ")}</p>
      <button
        type="button"
        className="text-link"
        disabled={checking}
        onClick={async () => {
          setChecking(true)
          try {
            if ((await verify()) && link.current) {
              link.current.click()
              say("记录表只含表头，请用自己的材料填写。")
            }
          } finally {
            setChecking(false)
          }
        }}
      >
        <Download size={16} />
        {checking ? "正在核对来源…" : "下载空白记录表 CSV"}
      </button>
      <a
        ref={link}
        hidden
        href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
        download={"空白记录表-" + project.choice + ".csv"}
      />
    </div>
  )
}

function Evidence({ project, active = false }: { project: Project; active?: boolean }) {
  const { change, storage } = usePortal()
  return (
    <section className="evidence">
      <h3>写下第一条试做记录</h3>
      <p className="plan-help">
        {storage === "local" ? "自动保存在本机。" : "仅临时保存。"}不发送给
        AI，也不写入导师讨论单。请跳过个人信息。
      </p>
      {active && <BlankSheet project={project} />}
      {(Object.keys(entryNames) as (keyof RecordLine)[]).map((field) => (
        <label className="plan-field" key={field}>
          <span>{entryNames[field]}</span>
          <textarea
            rows={2}
            id={field === "material" ? "trial-material" : undefined}
            maxLength={180}
            value={project.record[field]}
            placeholder={
              field === "material"
                ? "例如一张自己画的草图、五条模拟记录"
                : field === "result"
                  ? "还没做就先留空。只记录亲自观察到的情况。"
                  : "下一次只改变哪一项？"
            }
            onChange={(e) =>
              change({ type: "entry", key: project.key, field, value: e.target.value })
            }
          />
        </label>
      ))}
    </section>
  )
}

export function Practice({
  project,
  revise,
  startOver,
}: {
  project: Project
  revise: () => void
  startOver: () => void
}) {
  const { catalog, shelf, change, storage, revisionIssue } = usePortal()
  const [confirm, open] = useState(false)
  const { key, direction: id, decision, progress } = project
  const d = catalog.directions.find((d) => d.id === id)
  const plan = useMemo(() => {
    if (!d || !unchanged(project, d)) return
    try {
      return planLesson(catalog, id, asProfile(project), decision, project.aided)
    } catch {
      return undefined
    }
  }, [catalog, d, id, decision, project])
  const aid = assistance(shelf, id)
  const removal = (
    <>
      <button type="button" className="text-link erase" onClick={() => open(true)}>
        <Trash2 size={15} />
        删除这份方案
      </button>
      {confirm && (
        <Dialog
          title="删除这份方案？"
          onClose={() => open(false)}
          styleName="search-panel confirm-panel"
        >
          <p>会同时清除它的进度和试做记录。其他方案、讨论单和收藏仍会保留。</p>
          <div className="actions">
            <button className="btn secondary" onClick={() => open(false)}>
              取消
            </button>
            <button
              className="btn danger"
              onClick={() => {
                change({ type: "removeProject", key })
                open(false)
                startOver()
              }}
            >
              确认删除方案
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
  if (!plan || !d || !d.route || revisionIssue)
    return (
      <>
        <h2>原方向有变化，请重新核对</h2>
        <p className="lead">
          当前不能继续引用或导出。你选的「{decision.subject}」与自己的记录仍在本机。
        </p>
        {decision.aim && <p>{decision.aim}</p>}
        {decision.criterion && <p>{decision.criterion}</p>}
        <Evidence project={project} />
        {removal}
      </>
    )
  const w = primary(catalog, d)
  const entry = sourceEntry(w)
  const completed = progress.filter((n) => n <= plan.timeline.length).length
  const nextWeek = plan.timeline.findIndex((_, i) => !progress.includes(i + 1))
  return (
    <>
      <h2>{plan.draft.title}</h2>
      <p className="lead">{plan.draft.question}</p>
      <div className="plan-meta">
        <span>
          {plan.shortLimits}
          {plan.reserve > 0 ? " · 另留 " + plan.reserve + " 周机动" : ""}
        </span>
        <button className="text-link" onClick={revise}>
          改做另一版
        </button>
      </div>
      {decision.aim && <p className="personal-aim">我的考虑　{decision.aim}</p>}
      {decision.criterion && <p className="personal-aim">我的判断依据　{decision.criterion}</p>}
      <section className="today">
        <h3>
          {nextWeek === 0
            ? "今天先做这一件事"
            : nextWeek < 0
              ? "准备和导师讨论"
              : "接着做第 " + (nextWeek + 1) + " 周"}
        </h3>
        <p>{nextWeek < 0 ? plan.draft.ask : plan.timeline[nextWeek].task}</p>
        {nextWeek === 0 && <p>{plan.tool}</p>}
        <strong>完成标志</strong>
        <p>
          {nextWeek < 0
            ? "带着作品证据、验证记录与待确认的问题去见导师。"
            : nextWeek === 0
              ? "能展示" + plan.timeline[0].proof + "。"
              : plan.timeline[nextWeek].proof}
        </p>
        {nextWeek === 0 && <small>{plan.confirmation}</small>}
      </section>
      <Rehearsal title={project.choice} />
      <details className="plan-detail">
        <summary>
          看一遍准备、操作和检查的小样
          <ChevronDown size={16} />
        </summary>
        <div>
          <p className="plan-help">
            这是「{d.title}」的练习小样。请按自己选的具体问题更换对象和操作，重新验证。
          </p>
          <ol>
            {d.route.sample.map((t, i) => (
              <li key={i}>
                <strong>{["准备", "操作", "检查"][i]}</strong>　{t}
              </li>
            ))}
          </ol>
          <ExportButton practice={d} />
        </div>
      </details>
      <details className="plan-detail">
        <summary>
          对照原作，找出我改了什么
          <ChevronDown size={16} />
        </summary>
        <div>
          <Link className="text-link" href={pathHref(d)} target="_blank" rel="noopener noreferrer">
            《{w.title}》的选题思路
            <ArrowRight size={16} />
          </Link>
          <p>{w.guide?.look}</p>
          <p>{d.route.pivot}</p>
          <p>{plan.draft.difference}</p>
          <p className="plan-help">{w.guide?.boundary}</p>
          {d.workIds.map((ref) => {
            const raw = catalog.works.find((w) => w.id === ref)!
            return (
              <External key={ref} href={raw.url}>
                {originalLabel(raw)}《{raw.original}》
              </External>
            )
          })}
          {entry && <External href={entry.href}>{entry.label}</External>}
        </div>
      </details>
      <Evidence project={project} active />
      <section className="schedule">
        <h3>
          按周推进{" "}
          <span>
            {completed} / {plan.timeline.length} 周已完成
          </span>
        </h3>
        <p className="plan-help">完成一周后勾选，顶部就会提示下一步。这里按最小验证范围估算。</p>
        {plan.timeline.map(({ task, proof }, i) => (
          <label key={i} data-done={progress.includes(i + 1)}>
            <input
              type="checkbox"
              aria-label={"完成第 " + (i + 1) + " 周"}
              checked={progress.includes(i + 1)}
              onChange={(e) => change({ type: "tick", key, week: i + 1, on: e.target.checked })}
            />
            <strong>第 {i + 1} 周</strong>
            <span>
              {task}
              <small>留下　{proof}</small>
            </span>
          </label>
        ))}
      </section>
      <section className="plan-handoff">
        <h3>见导师前，再核对一遍</h3>
        <dl className="plan-logic">
          <div>
            <dt>试做范围</dt>
            <dd>{plan.draft.scope}</dd>
          </div>
          <div>
            <dt>成果</dt>
            <dd>{d.deliverable}</dd>
          </div>
          <div>
            <dt>验证</dt>
            <dd>{plan.draft.method}</dd>
          </div>
          {plan.draft.scope !== d.scope && (
            <div>
              <dt>可选扩展</dt>
              <dd>
                {d.scope} {d.measure}
              </dd>
            </div>
          )}
          <div>
            <dt>遇到困难</dt>
            <dd>
              {d.risk}
              {d.fallback}
            </dd>
          </div>
          <div>
            <dt>问导师</dt>
            <dd>{plan.draft.ask}</dd>
          </div>
        </dl>
        <p className="plan-help">
          {project.aided
            ? creditFor(project.aided) + " 曾辅助选题，须自行核对并按学校要求披露。"
            : "本方案由选定内容整理。"}
          导出包含选定的对象、回答和周计划，不包含试做笔记。
        </p>
        <div className="practice-controls">
          <ExportButton project={project} />
          <Transfer key={key} id={id} proposal={plan.draft} />
        </div>
        {aid && !project.aided && (
          <p className="plan-help">
            该方向的其他记录有{creditFor(aid)}辅助历史。请在讨论单里据实说明。
          </p>
        )}
      </section>
      <div className="plan-end">
        <span>
          <Check size={16} />
          {storage === "local" ? "已加入本机方案" : "当前暂存"}
        </span>
        {removal}
      </div>
    </>
  )
}
