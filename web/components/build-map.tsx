import { ArrowRight } from "lucide-react"
import { accessNames } from "@/lib/blueprint"
import { activeBook } from "@/lib/build-book"
import { callLabel, findColumn, tableProblems, endpointProblems } from "@/lib/build-checks"
import type { Sheet } from "./build-shared"

export default function BuildMap({ b, p, show }: Sheet) {
  const { tables, endpoints, units } = activeBook(b, p)
  const db = tableProblems(tables),
    api = endpointProblems(b, p)
  return (
    <section aria-label="全案对照" className="build-index">
      <p className="cs-sub">
        对照每张表的主键和关联，再按接口追到读写的表。点名称可以回到对应位置修改。
      </p>
      <h4 id="build-map-heading" tabIndex={-1}>
        数据表与关联
      </h4>
      {tables.map((t, i) => {
        const primary = t.columns
          .filter((c) => c.role === "primary")
          .map((c) => c.name)
          .join(" + ")
        const refs = t.columns
          .filter((c) => c.target)
          .map((c) => {
            const link = findColumn(tables, c.target)
            return c.name + " → " + (link ? link.table.name + "." + link.column.name : "待重新关联")
          })
        const issue = db.find((x) => x.target === t.entity)
        return (
          <div key={t.entity} className="build-index-row">
            <button className="line-link" onClick={() => show("tables", t.entity)}>
              {b.entities.find((e) => e.id === t.entity)?.name || "表 " + (i + 1)} ·{" "}
              {t.name || "待命名"}
              <ArrowRight size={14} />
            </button>
            <div>
              <p>主键 · {primary || "待指定"}</p>
              {refs.map((ref, i) => (
                <p key={i}>外键 · {ref}</p>
              ))}
              <p className="cs-hint">{t.columns.map((c) => c.name + " " + c.type).join("、")}</p>
              {issue && <p className="build-failed">{issue.message}</p>}
            </div>
          </div>
        )
      })}
      <h4>接口与模块</h4>
      {units.map((u) => {
        const links = tables.flatMap((t) => {
          const mode = b.access.find((x) => x.entity === t.entity && x.feature === u.feature)?.mode
          return mode ? [{ t, mode }] : []
        })
        return (
          <div className="build-index-row" key={u.feature}>
            <div>
              <strong>{u.module || "模块待填写"}</strong>
              <p>{u.name || "功能待填写"}</p>
              <button className="text-link" onClick={() => show("work", "batch-" + u.batch)}>
                第 {u.batch} 批任务
                <ArrowRight size={14} />
              </button>
            </div>
            <div>
              {endpoints
                .filter((a) => a.feature === u.feature)
                .map((a) => (
                  <div key={a.id}>
                    <button className="line-link" onClick={() => show("calls", a.id)}>
                      {callLabel(a)}
                      <ArrowRight size={14} />
                    </button>
                    <p>
                      {a.request || "输入待补"} → {a.response || "返回待补"}
                    </p>
                    <p className="cs-hint">异常 · {a.error || "待补"}</p>
                    {api
                      .filter((x) => x.target === a.id)
                      .map((x) => (
                        <p key={x.message} className="build-failed">
                          {x.message}
                        </p>
                      ))}
                  </div>
                ))}
              <div className="cs-actions">
                {links.map(({ t, mode }) => (
                  <button
                    key={t.entity}
                    className="text-link"
                    onClick={() => show("tables", t.entity)}
                  >
                    {accessNames[mode]} {t.name || "未命名表"}
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
