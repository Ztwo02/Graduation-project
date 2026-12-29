"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FolderOpen,
  Printer,
  ClipboardCheck,
} from "lucide-react"
import { type Blueprint, type DesignEdit } from "@/lib/blueprint"
import { findReference, type ComputingRoute } from "@/lib/computing"
import { designReport, designMarkdown, inspectDesign, parts, type Part } from "@/lib/design-review"
import { usePortal } from "./portal"
import { DataFields, FeatureFields, IdeaFields, TestFields, WeekFields } from "./cs-fields"

const Assessment = dynamic(() => import("./design-assessment"), {
  loading: () => (
    <p className="tip" role="status">
      正在检查这份方案…
    </p>
  ),
})

function Preview({ b, route }: { b: Blueprint; route?: ComputingRoute }) {
  const { verify, revisionIssue, say, shelf } = usePortal()
  const sections = designReport(b, route, shelf.designReviews[b.key]?.services)
  const md = designMarkdown(sections)
  const [confirmed, confirm] = useState<string>()
  const [pending, wait] = useState(false)
  const [problem, warn] = useState("")
  const page = useRef<HTMLDivElement>(null)
  const approved = confirmed === md
  const linked = !!(b.origin || b.reading)
  const blocked = !!revisionIssue && linked
  useEffect(() => {
    if (!approved) confirm(undefined)
  }, [approved])
  async function exportFile(print = false) {
    if (!approved || pending || blocked) return
    const node = page.current
    if (!node) return
    const valid = () =>
      node === page.current && node.querySelector<HTMLInputElement>(".cs-tick input")?.checked
    wait(true)
    warn("")
    try {
      if ((linked && !(await verify())) || !valid()) return
      const file = new Blob([md], { type: "text/markdown;charset=utf-8" })
      if ((linked && !(await verify())) || !valid()) return
      if (print) {
        node.dataset.print = "true"
        try {
          window.print()
        } finally {
          delete node.dataset.print
        }
        return
      }
      const url = URL.createObjectURL(file)
      try {
        const a = document.createElement("a")
        a.href = url
        a.download = "毕设指南针-计算机技术方案.md"
        document.body.append(a)
        a.click()
        a.remove()
        say("技术方案已生成")
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      }
    } catch {
      warn("导出未完成。你可以先复制预览中的文字，稍后重试。")
    } finally {
      if (page.current) wait(false)
    }
  }
  return (
    <div className="cs-preview" ref={page}>
      <p className="cs-sub">
        请核对下方的讨论稿。只导出当前方案，不附带其他草稿、试做笔记和导师反馈。
      </p>
      <article className="cs-document">
        <h3>计算机毕设技术方案 · 讨论稿</h3>
        {sections.map((section) => (
          <section
            className={section.heading === "测试设计" ? "cs-test-section" : undefined}
            key={section.heading}
          >
            <h4>{section.heading}</h4>
            <dl>
              {section.lines.map(([label, content], i) => (
                <div key={i}>
                  <dt>{label}</dt>
                  <dd>
                    {route && section.heading === "参考与说明" && content === route.work.url ? (
                      <a href={content} target="_blank" rel="noopener noreferrer">
                        {content}
                      </a>
                    ) : (
                      content
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </article>
      <label className="cs-tick">
        <input
          type="checkbox"
          checked={approved}
          disabled={pending || blocked}
          onChange={(e) => confirm(e.target.checked ? md : undefined)}
        />
        我已核对内容、引用与 AI 使用说明，愿意导出这份讨论稿
      </label>
      <div className="cs-actions">
        <button
          disabled={!approved || pending || blocked}
          className="btn primary"
          onClick={() => exportFile()}
        >
          <Download size={16} />
          下载 Markdown
        </button>
        <button
          disabled={!approved || pending || blocked}
          className="btn secondary"
          onClick={() => exportFile(true)}
        >
          <Printer size={16} />
          打印或存为 PDF
        </button>
      </div>
      {problem && (
        <p role="alert" className="cs-error">
          {problem}
        </p>
      )}
      {pending && (
        <p role="status" className="tip">
          正在准备导出…
        </p>
      )}
    </div>
  )
}

const steps = Object.keys(parts) as Part[]
export default function Editor({
  b,
  routes,
  part,
  changePart,
  back,
  mine,
}: {
  b: Blueprint
  routes: ComputingRoute[]
  part: Part
  changePart: (p: Part, locate?: (root: HTMLElement) => HTMLElement | null) => void
  back: () => void
  mine: () => void
}) {
  const { change, storage, revisionIssue } = usePortal()
  const { issues, covered, core } = inspectDesign(b)
  // Keep the previous local checklist while visiting other chapters of
  // this design. AI replies, draft edits and grants never leave Assessment.
  const [baseline, saveBaseline] = useState<{ id: string; problem: string }[]>()
  const pos = steps.indexOf(part)
  const ref = b.origin ?? b.reading
  const route = findReference(routes, ref)
  const paused = !!ref && (!route || !!revisionIssue)
  const current = issues.filter((i) => i.part === part)
  const write = (edit: DesignEdit) => change({ type: "editDesign", key: b.key, edit })
  const fields = { b, write }
  return (
    <>
      <div className="cs-tools">
        <button className="line-link" onClick={back}>
          <ArrowLeft size={16} />
          返回技术方向
        </button>
        <button className="line-link" onClick={mine}>
          <FolderOpen size={16} />
          我的技术方案
        </button>
      </div>
      <div className="cs-editor">
        <aside>
          <h2>{b.overview.title.trim() || "未命名方案"}</h2>
          <p className="tip">
            {b.origin ? "从作品开始" : "自拟题目"} ·{" "}
            {storage === "local"
              ? "本机自动保存"
              : storage === "session"
                ? "仅当前标签页"
                : "仅当前页面"}
          </p>
          <nav aria-label="技术方案章节">
            {steps
              .filter((p) => p !== "review")
              .map((p) => (
                <button
                  key={p}
                  aria-current={part === p ? "step" : undefined}
                  onClick={() => changePart(p)}
                >
                  <span>{parts[p]}</span>
                  {p !== "preview" && !issues.some((issue) => issue.part === p) && (
                    <>
                      <Check size={16} aria-hidden="true" />
                      <span className="sr-only">基本内容已填写</span>
                    </>
                  )}
                </button>
              ))}
            <button
              className="assessment-open"
              aria-current={part === "review" ? "step" : undefined}
              onClick={() => changePart("review")}
            >
              <span>
                <ClipboardCheck size={17} />
                方案评审
              </span>
              <span className="assessment-method">
                本机检查 · 可选 AI <ArrowRight size={14} />
              </span>
            </button>
          </nav>
          <p className="cs-meter">
            首版用例覆盖{" "}
            <strong>
              {covered} / {core.length}
            </strong>
          </p>
          <p className="tip">按已写预期的功能计数，未运行测试。</p>
          {part !== "review" && issues.length > 0 && (
            <div className="cs-gap">
              <strong>可以先补这里</strong>
              <p>{issues[0].message}</p>
              {issues[0].part !== part && (
                <button className="text-link" onClick={() => changePart(issues[0].part)}>
                  去补充
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
        </aside>
        <div className="cs-edit-body">
          <h3>{parts[part]}</h3>
          {paused && (
            <p className="cs-error" role="status">
              参考作品暂时无法核对。已保留你的文字，暂停引用和导出。
            </p>
          )}
          {part === "idea" && (
            <IdeaFields {...fields} routes={routes} refRoute={paused ? undefined : route} />
          )}
          {part === "scope" && <FeatureFields {...fields} />}
          {part === "data" && <DataFields {...fields} />}
          {part === "cases" && <TestFields {...fields} />}
          {part === "week" && <WeekFields {...fields} />}
          {part === "review" && (
            <Assessment
              b={b}
              route={paused ? undefined : route}
              paused={paused}
              go={changePart}
              previous={baseline}
              savePrevious={saveBaseline}
            />
          )}
          {part === "preview" &&
            (!paused ? (
              <Preview b={b} route={route} />
            ) : (
              <button className="text-link" onClick={() => changePart("idea")}>
                回到方案编辑
              </button>
            ))}
          {current.length > 0 && (
            <div className="cs-checks">
              <strong>这一节还可以补充</strong>
              <ul>
                {current.map((x) => (
                  <li key={x.message}>{x.message}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="cs-actions cs-next">
            {pos > 0 && (
              <button className="text-link" onClick={() => changePart(steps[pos - 1])}>
                <ArrowLeft size={16} />
                上一步
              </button>
            )}
            {pos < steps.length - 1 && (
              <button className="btn primary" onClick={() => changePart(steps[pos + 1])}>
                {parts[steps[pos + 1]]}
                <ArrowRight size={16} />
              </button>
            )}
            {part === "preview" && route && !paused && (
              <Link className="text-link" href={"/desk?tab=plan&direction=" + route.item.id}>
                按参考方向去试做
                <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
