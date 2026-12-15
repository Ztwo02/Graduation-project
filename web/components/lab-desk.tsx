"use client"

import Link from "next/link"
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react"
import { Cover } from "./common"
import { usePortal } from "./portal"
import { primary, pathHref, type Direction } from "@/lib/model"
import { labFor, labHref, labs } from "@/lib/labs"
import { TrialLab } from "./trial-lab"

export default function LabDesk({ id }: { id: string }) {
  const { catalog, revisionIssue } = usePortal()
  const options = labs.flatMap((l) => {
    const d = catalog.directions.find((d) => d.id === l.id)
    return d && labFor(d, 0) ? [{ d, lab: l, w: primary(catalog, d) }] : []
  })
  const current = options.find((x) => x.lab.id === id)
  return (
    <div className="plan-workspace lab-workspace">
      <aside aria-label="选择动手示例">
        <Link className="text-link" href="/desk?tab=plan">
          <ArrowLeft size={16} />
          回到定制方案
        </Link>
        <nav aria-label="动手试一次">
          {options.map(({ w, lab }) => (
            <Link
              key={lab.id}
              aria-current={lab.id === id ? "page" : undefined}
              href={labHref(lab.id)}
            >
              <span className="mini-cover">
                <Cover work={w} kind="small" />
              </span>
              <span>
                {lab.label}
                <small>{lab.field}</small>
              </span>
            </Link>
          ))}
        </nav>
      </aside>
      <div className="plan-flow">
        {!current || revisionIssue ? (
          <>
            <h2>暂时无法打开这条练习</h2>
            <p className="lead">{revisionIssue ?? "题库里没有相符的练习，请换一个示例。"}</p>
          </>
        ) : (
          <>
            <h2>{current.lab.title}</h2>
            <TrialLab
              key={current.lab.id}
              lab={current.lab}
              finish={
                <>
                  <Link className="btn primary" href={"/desk?tab=plan&direction=" + current.d.id}>
                    用这个方向做方案
                    <ArrowRight size={16} />
                  </Link>
                  <Link className="text-link" href={pathHref(current.d)}>
                    参考作品《{current.w.title}》
                  </Link>
                </>
              }
            />
            <p className="plan-help">
              练习由编辑另拟。进入方案后，请换用自己的材料再试。练习结果不会复制到方案或发送给 AI。
            </p>
          </>
        )}
      </div>
    </div>
  )
}

export function LabInPlan({
  direction,
  focus,
  start,
}: {
  direction: Direction
  focus: 0 | 1
  start: () => void
}) {
  const lab = labFor(direction, focus)
  if (!lab) return null
  return (
    <details className="plan-detail lab-detail">
      <summary>
        动手练习 · {lab.label}
        <ChevronDown size={16} />
      </summary>
      <div>
        <h4>{lab.title}</h4>
        <TrialLab
          lab={lab}
          finish={
            <button type="button" className="btn primary" onClick={start}>
              回到我的试做记录
              <ArrowRight size={16} />
            </button>
          }
        />
      </div>
    </details>
  )
}
