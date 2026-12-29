"use client"
import { useEffect, useRef, useState } from "react"
import { Download, Printer } from "lucide-react"
import { designMarkdown, type DesignSection } from "@/lib/design-review"
import type { ComputingRoute } from "@/lib/computing"
import { usePortal } from "./portal"

export default function TechnicalDocument({
  sections,
  route,
  mode = "design",
}: {
  sections: DesignSection[]
  route?: ComputingRoute
  mode?: "build" | "design"
}) {
  const { verify, revisionIssue, say } = usePortal()
  const build = mode === "build"
  const md = designMarkdown(sections, mode)
  const [confirmed, confirm] = useState<string>()
  const [pending, wait] = useState(false)
  const [problem, warn] = useState("")
  const page = useRef<HTMLDivElement>(null)
  const approved = confirmed === md
  const linked = !!route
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
        a.download = build ? "毕设指南针-计算机毕设实施单.md" : "毕设指南针-计算机技术方案.md"
        document.body.append(a)
        a.click()
        a.remove()
        say(build ? "实施单已生成" : "技术方案已生成")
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
        {build
          ? "请逐项核对下方的实施单。仅导出预览内容，证据位置为文字，不会上传附件。"
          : "请核对下方的讨论稿。只导出当前方案，不附带其他草稿、试做笔记和导师反馈。"}
      </p>
      <article
        id={build ? "build-document" : undefined}
        tabIndex={build ? -1 : undefined}
        className="cs-document"
      >
        <h3>{build ? "计算机毕设实施单" : "计算机毕设技术方案 · 讨论稿"}</h3>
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
        {build
          ? "我已核对所选记录、证据和引用，愿意导出这份实施单"
          : "我已核对内容、引用与 AI 使用说明，愿意导出这份讨论稿"}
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
