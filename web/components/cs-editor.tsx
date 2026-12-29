"use client"
import { useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { ArrowLeft, ArrowRight, Check, ListChecks, FolderOpen, ClipboardCheck } from "lucide-react"
import { type Blueprint, type DesignEdit } from "@/lib/blueprint"
import { findReference, type ComputingRoute } from "@/lib/computing"
import { designReport, inspectDesign, parts, type Part } from "@/lib/design-review"
import TechnicalDocument from "./technical-document"
import { usePortal } from "./portal"
import { DataFields, FeatureFields, IdeaFields, TestFields, WeekFields } from "./cs-fields"

const Assessment = dynamic(() => import("./design-assessment"), {
  loading: () => (
    <p className="tip" role="status">
      正在检查这份方案…
    </p>
  ),
})

const Implementation = dynamic(() => import("./implementation"), {
  loading: () => (
    <p className="tip" role="status">
      正在打开实施指导…
    </p>
  ),
})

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
  const { change, storage, revisionIssue, shelf } = usePortal()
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
              .filter((p) => p !== "review" && p !== "build")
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
            <button
              className="assessment-open build-open"
              aria-current={part === "build" ? "step" : undefined}
              onClick={() => changePart("build")}
            >
              <span>
                <ListChecks size={17} />
                实施指导
              </span>
              <span className="assessment-method">
                {shelf.builds[b.key] ? "继续实施" : "从建表到验收"} <ArrowRight size={14} />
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
          {part !== "review" && part !== "build" && issues.length > 0 && (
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
          <h3 tabIndex={part === "build" ? -1 : undefined}>{parts[part]}</h3>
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
          {part === "build" && (
            <Implementation
              b={b}
              route={paused ? undefined : route}
              paused={paused}
              go={changePart}
            />
          )}
          {part === "preview" &&
            (!paused ? (
              <TechnicalDocument
                sections={designReport(b, route, shelf.designReviews[b.key]?.services)}
                route={route}
              />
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
          {part !== "build" && (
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
          )}
        </div>
      </div>
    </>
  )
}
