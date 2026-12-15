"use client"
import { assistance } from "@/lib/shelf"
import { useEffect, useRef, useState } from "react"
import { Download } from "lucide-react"
import type { Direction } from "@/lib/model"
import { usePortal } from "./portal"
import { checkDraft, ExportError } from "@/lib/pdf-validate"
import type { Assistance } from "@/lib/services"
import type { Draft } from "@/lib/shelf"

let fontPromise: Promise<Uint8Array> | undefined
function getFont() {
  return (fontPromise ??= fetch("/fonts/discussion.ttf", { cache: "force-cache" })
    .then(async (r) => {
      if (!r.ok) throw Error()
      return new Uint8Array(await r.arrayBuffer())
    })
    .catch(() => {
      fontPromise = undefined
      throw new ExportError("无法加载中文字体。请检查本地服务后重试。")
    }))
}

import type { Debrief } from "@/lib/debrief"
import type { Project } from "@/lib/projects"
type Props =
  | ((
      | {
          brief?: { item: Direction; draft: Draft; assisted: Assistance }
          practice?: never
          project?: never
        }
      | { practice: Direction; brief?: never; project?: never }
      | { project: Project; brief?: never; practice?: never }
    ) & { debrief?: never; confirmed?: never })
  | { debrief: Debrief; confirmed: boolean; brief?: never; practice?: never; project?: never }
export function ExportButton({ brief, practice, project, debrief, confirmed }: Props) {
  const { catalog, shelf, storage, say, verify, revisionIssue, refresh } = usePortal()
  const [pending, setPending] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const [warning, warn] = useState("")
  const error = brief ? checkDraft(brief.draft)[0] : undefined
  const label = debrief
    ? "试做复盘单"
    : project
      ? "行动方案"
      : practice
        ? "首周练习单"
        : brief
          ? "讨论单"
          : "灵感清单"
  const id = debrief?.target.direction ?? project?.direction ?? practice?.id ?? brief?.item.id
  async function download() {
    if (error || pending || (debrief && !confirmed)) return
    setPending(true)
    warn("")
    try {
      if (!(await verify())) return
      const [{ briefPdf, listPdf, practicePdf, projectPdf, debriefPdf }, font] = await Promise.all([
        import("@/lib/pdf"),
        getFont(),
      ])
      const data = debrief
        ? await debriefPdf(font, catalog, debrief)
        : project
          ? await projectPdf(font, catalog, project)
          : practice
            ? await practicePdf(font, catalog, practice.id, assistance(shelf, practice.id))
            : brief
              ? await briefPdf(font, catalog, brief.item, brief.draft, brief.assisted)
              : await listPdf(font, catalog, shelf)
      if (!mounted.current) return
      if (!(await verify()) || !mounted.current) return
      const url = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: "application/pdf" }))
      const a = document.createElement("a")
      a.href = url
      a.download = "毕设指南针-" + label + (id ? "-" + id : "") + ".pdf"
      document.body.append(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      say(label + " PDF 已生成")
    } catch (e) {
      warn(e instanceof ExportError ? e.message : "PDF 生成失败，请刷新后重试。也可以先复制文字。")
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="export-box">
      <button
        type="button"
        className={practice ? "text-link download-practice" : "btn primary"}
        disabled={!!error || pending || (!!debrief && !confirmed) || storage === "reading"}
        aria-busy={pending}
        onClick={download}
      >
        <Download size={17} />
        {pending ? "正在生成 PDF…" : "导出" + label + " PDF"}
      </button>
      {revisionIssue && (
        <p className="form-error">
          {revisionIssue}{" "}
          <button className="text-link" onClick={refresh}>
            刷新作品库
          </button>
        </p>
      )}
      {(warning || error) && (
        <p role="alert" className="form-error">
          {error || warning}
        </p>
      )}
    </div>
  )
}
