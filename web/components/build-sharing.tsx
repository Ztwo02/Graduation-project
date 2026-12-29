import { useState } from "react"
import { ArrowLeft } from "lucide-react"
import { activeBook } from "@/lib/build-book"
import { batchList, batchStatus, callLabel } from "@/lib/build-checks"
import { buildReport, isLatest, nothingSelected, localDate, runLabel } from "@/lib/build-report"
import { type Sheet, focusBuild } from "./build-shared"
import TechnicalDocument from "./technical-document"
import { usePortal } from "./portal"

function toggle<T>(list: T[], key: T) {
  return list.includes(key) ? list.filter((t) => t !== key) : [...list, key]
}

export function Sharing({ b, p, route, show }: Sheet) {
  const { shelf } = usePortal()
  const [pick, select] = useState(nothingSelected)
  const { tables, endpoints, units } = activeBook(b, p)
  const sections = buildReport(b, p, pick, route, shelf.designReviews[b.key]?.services)
  return (
    <>
      <section className="build build-share" aria-label="选择导出内容">
        <div className="build-line">
          <h4 id="build-share-heading" tabIndex={-1}>
            这次想给导师看什么？
          </h4>
          <button
            className="line-link"
            disabled={!sections.length}
            onClick={() => select(nothingSelected())}
          >
            取消全部选择
          </button>
        </div>
        <p className="cs-sub">
          实施单保留题目、核对状态、来源与评审服务标记。请另行说明 AI
          的实际用途。选择批次会附上任务和进度。实测原文、证据位置单独选择。
        </p>
        <div className="build-checklist">
          <fieldset>
            <legend>数据表</legend>
            {tables.map((t, i) => (
              <label key={t.entity} className="cs-tick">
                <input
                  type="checkbox"
                  checked={pick.tables.includes(t.entity)}
                  onChange={() => select({ ...pick, tables: toggle(pick.tables, t.entity) })}
                />
                {t.name || "表 " + (i + 1)} · {t.columns.length} 个字段
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>接口</legend>
            {endpoints.map((a, i) => (
              <label key={a.id} className="cs-tick">
                <input
                  type="checkbox"
                  checked={pick.endpoints.includes(a.id)}
                  onChange={() => select({ ...pick, endpoints: toggle(pick.endpoints, a.id) })}
                />
                {i + 1} · {units.find((u) => u.feature === a.feature)?.name} · {callLabel(a)}
              </label>
            ))}
          </fieldset>
        </div>
        <fieldset>
          <legend>开发批次</legend>
          {batchList(b, p).map((batch) => {
            const s = batchStatus(b, p, batch)
            return (
              <label key={batch} className="cs-tick">
                <input
                  type="checkbox"
                  checked={pick.batches.includes(batch)}
                  onChange={() => select({ ...pick, batches: toggle(pick.batches, batch) })}
                />
                第 {batch} 批 · {Array.from(new Set(s.units.map((u) => u.module))).join("、")} ·{" "}
                {s.tasks.length} 项任务
              </label>
            )
          })}
        </fieldset>
        <fieldset>
          <legend>实测记录</legend>
          {!p.runs.length && (
            <p className="cs-sub">还没有提交实测。可以只选上面的设计内容，未提交的草稿不会导出。</p>
          )}
          {p.runs.map((r, i) => {
            const active = pick.runs.includes(r.id)
            return (
              <div className="build-option" key={r.id}>
                <label className="cs-tick">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() =>
                      select({
                        ...pick,
                        runs: toggle(pick.runs, r.id),
                        evidence: pick.evidence.filter((id) => id !== r.id),
                      })
                    }
                  />
                  <span>
                    第 {p.runs.length - i} 次记录 · {r.name} · {runLabel(r)}
                    {!isLatest(b, p, r) ? " · 历史" : ""}
                    <small>
                      {localDate(r.at)} · {r.test.input}
                    </small>
                  </span>
                </label>
                {active && (
                  <label className="cs-tick">
                    <input
                      type="checkbox"
                      checked={pick.evidence.includes(r.id)}
                      onChange={() => select({ ...pick, evidence: toggle(pick.evidence, r.id) })}
                    />
                    附上证据位置 · {r.evidence}
                  </label>
                )}
              </div>
            )
          })}
        </fieldset>
        <div className="build-next">
          <button className="line-link" onClick={() => show("tests")}>
            <ArrowLeft size={14} />
            返回阶段验收
          </button>
          {sections.length ? (
            <button className="btn secondary" onClick={() => focusBuild("build-document")}>
              查看下方预览
            </button>
          ) : (
            <span className="tip">至少选择一项才能预览。</span>
          )}
        </div>
      </section>
      {!!sections.length && <TechnicalDocument sections={sections} mode="build" route={route} />}
    </>
  )
}
