"use client"
import { useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  X,
  Check,
} from "lucide-react"
import {
  fields,
  sectors,
  levels,
  sourceLabels,
  recordLabels,
  facts,
  type Work,
  type Field,
  type Sector,
} from "@/lib/model"
import { explore, plans, type SearchFilters } from "@/lib/match"
import { usePortal } from "./portal"
import { Gallery, Cover, BookmarkButton, Empty, Dialog } from "./common"

const two = (n: number) => String(n).padStart(2, "0")
export function Spotlight() {
  const { catalog } = usePortal()
  const featured = useMemo(
    () => catalog.works.filter((w) => w.feature !== null).sort((a, b) => a.feature! - b.feature!),
    [catalog],
  )
  const [selection, setPos] = useState(0)
  // A catalogue refresh can remove the currently selected feature.
  const pos = selection < featured.length ? selection : 0
  const work = featured[pos]
  if (!work) return null
  const count = featured.length
  return (
    <section className="hero" aria-label="精选作品" aria-roledescription="手动轮播">
      <div className="stage" aria-hidden="true">
        {featured.map((w, i) => (
          <div key={w.id} className={"frame" + (i === pos ? " selected" : "")}>
            <Cover work={w} kind="hero" eager={i === 0} />
          </div>
        ))}
      </div>
      <div className="wrap stage-inner">
        <div className="stage-copy" aria-live="polite" aria-atomic="true">
          <h1
            className={
              work.id === "travel"
                ? "brush long-title"
                : ["xiangbo", "herbal", "camera"].includes(work.id)
                  ? "brush"
                  : ""
            }
          >
            {work.title}
          </h1>
          <p className="stage-meta">
            {facts(work)}
            {work.source === "author" && (
              <span className="stage-source">{"  ·  " + sourceLabels.author}</span>
            )}
          </p>
          <p className="stage-intro">{work.teaser}</p>
          <div className="stage-links">
            <Link className="btn lime" href={"/works/" + work.id}>
              查看作品
              <ArrowUpRight size={19} />
            </Link>
            <BookmarkButton work={work} className="circle glass" />
            <Link href="/desk?tab=plan" className="start-planning">
              从零选题
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
        <div className="hero-tools">
          {count > 1 && (
            <div className="progress" aria-label="切换精选作品">
              <span>{two(pos + 1)}</span>
              <div>
                {featured.map((w, i) => (
                  <button
                    key={w.id}
                    aria-label={"第 " + (i + 1) + " 件，" + w.title}
                    title={w.title}
                    onClick={() => setPos(i)}
                    aria-pressed={pos === i}
                  />
                ))}
              </div>
              <span>{two(count)}</span>
            </div>
          )}
          <div className="hero-next">
            <small>
              <span>全站</span>封面为 AI 配图
            </small>
            {count > 1 && (
              <>
                <button
                  className="glass circle"
                  aria-label="上一件"
                  onClick={() => setPos((pos + count - 1) % count)}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="glass circle"
                  aria-label="下一件"
                  onClick={() => setPos((pos + 1) % count)}
                >
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
const planNote =
  "都可单人用现有电脑完成，无需招募受访者、到场、专用设备或企业数据。四周指最小验证周期。"
function Filters({
  current,
  finish,
  close,
}: {
  current: SearchFilters
  finish: (updated: SearchFilters) => void
  close: () => void
}) {
  const { catalog } = usePortal()
  const [f, set] = useState(current)
  const groups = [
    { label: "行业", key: "industry", list: Object.entries(sectors) },
    { label: "可用资源", key: "plan", list: Object.entries(plans) },
    { label: "可查材料", key: "record", list: Object.entries(recordLabels) },
    { label: "作品来源", key: "source", list: Object.entries(sourceLabels) },
    {
      label: "衍生选题难度",
      key: "level",
      list: levels.slice(1).map((s, i) => [String(i + 1), s]),
    },
  ] as const
  const count = explore(catalog, f).length
  return (
    <Dialog title="筛选作品" onClose={close}>
      <div className="panel-body">
        {groups.map((g) => (
          <fieldset key={g.key} className="group">
            <legend>{g.label}</legend>
            <div className="options">
              {[["", "不限"], ...g.list].map(([value, label]) => {
                const check = String(f[g.key] ?? "") === value
                return (
                  <button
                    key={value}
                    type="button"
                    className="choice"
                    aria-pressed={check}
                    onClick={() =>
                      set({
                        ...f,
                        [g.key]: value ? (g.key === "level" ? Number(value) : value) : undefined,
                      })
                    }
                  >
                    {label}
                    {check && <Check size={14} />}
                  </button>
                )
              })}
            </div>
            {g.key === "plan" && <p className="plan-note">{planNote}</p>}
          </fieldset>
        ))}
        <p className="tip">难度根据衍生方向的技能和验证要求估算。作品详情中可以查看具体范围。</p>
      </div>
      <div className="panel-actions">
        <button
          className="btn secondary"
          onClick={() => set({ field: current.field, q: current.q, order: current.order })}
        >
          重置
        </button>
        <button className="btn primary" onClick={() => finish(f)}>
          查看 {count} 件作品
        </button>
      </div>
    </Dialog>
  )
}
type Params = { get: (key: string) => string | null }
function parseFilters(p: Params): SearchFilters {
  const known = <V extends string>(k: string, dict: Record<V, unknown>) => {
    const value = p.get(k)
    return value && Object.hasOwn(dict, value) ? (value as V) : undefined
  }
  const level = Number(p.get("level"))
  const order = p.get("order")
  return {
    q: p.get("q")?.trim().slice(0, 80),
    field: known<Field>("field", fields),
    industry: known<Sector>("industry", sectors),
    plan: known("plan", plans),
    record: known<Work["record"]>("record", recordLabels),
    source: known<Work["source"]>("source", sourceLabels),
    level: [1, 2, 3].includes(level) ? level : undefined,
    order: order === "year" || order === "short" ? order : undefined,
  }
}
export function Explore() {
  const { catalog, ask } = usePortal()
  const params = useSearchParams()
  const [showFilters, toggle] = useState(false)
  const filter = parseFilters(params)
  const works = explore(catalog, filter)
  const showPath = !!(filter.plan || filter.level || filter.q || filter.order === "short")
  function apply(update: SearchFilters) {
    const p = new URLSearchParams()
    for (const [key, val] of Object.entries(update))
      if (val && val !== "curated") p.set(key, String(val))
    window.history.pushState(null, "", "/" + (p.size ? "?" + p : "") + "#exhibits")
    toggle(false)
  }
  const count = [filter.industry, filter.level, filter.record, filter.source, filter.plan].filter(
    Boolean,
  ).length
  const active = [
    { key: "q", val: filter.q ? "“" + filter.q + "”" : undefined },
    { key: "industry", val: filter.industry && sectors[filter.industry] },
    { key: "level", val: filter.level && levels[filter.level] },
    { key: "plan", val: filter.plan && plans[filter.plan] },
    { key: "record", val: filter.record && recordLabels[filter.record] },
    { key: "source", val: filter.source && sourceLabels[filter.source] },
  ].filter((t) => t.val)
  return (
    <section className="wrap exploration" id="exhibits" aria-label="探索作品">
      <div className="filter-bar">
        <h2>探索作品</h2>
        <div className="categories" aria-label="选择专业">
          <button
            aria-pressed={!filter.field}
            onClick={() => apply({ ...filter, field: undefined })}
          >
            全部
          </button>
          {Object.entries(fields).map(([id, title]) => (
            <button
              key={id}
              aria-pressed={id === filter.field}
              onClick={() => apply({ ...filter, field: id as Field })}
            >
              {title}
            </button>
          ))}
        </div>
        <div className="filter-actions">
          <button
            type="button"
            className="quick-plan"
            aria-pressed={filter.plan === "month"}
            onClick={() =>
              apply({ ...filter, plan: filter.plan === "month" ? undefined : "month" })
            }
          >
            <span aria-hidden="true">{filter.plan === "month" && <Check size={14} />}</span>
            {plans.month}
          </button>
          <label className="sort-control">
            <select
              aria-label="排序方式"
              value={filter.order ?? "curated"}
              onChange={(e) =>
                apply({ ...filter, order: e.target.value as SearchFilters["order"] })
              }
            >
              <option value="curated">精选排序</option>
              <option value="year">年份最新</option>
              <option value="short">周期最短</option>
            </select>
            <ChevronDown size={16} />
          </label>
          <button
            className="filter-open"
            aria-expanded={showFilters}
            aria-haspopup="dialog"
            onClick={() => toggle(true)}
          >
            <SlidersHorizontal size={17} />
            筛选
            {count > 0 && (
              <>
                <b>{count}</b>
                <span className="sr-only"> 项条件已启用</span>
              </>
            )}
          </button>
        </div>
      </div>
      {filter.field === "software" && (
        <Link className="text-link cs-exhibit-link" href="/desk?tab=cs">
          按技术方向选题，或自拟计算机毕设
          <ArrowRight size={16} />
        </Link>
      )}
      {!!active.length && (
        <div className="active-filters">
          {active.map((t) => (
            <button
              key={t.key}
              aria-label={"移除筛选 " + t.val}
              onClick={() => apply({ ...filter, [t.key]: undefined })}
            >
              {t.val}
              <X size={14} />
            </button>
          ))}
          <span>共 {works.length} 件</span>
          {filter.plan && (
            <span className="plan-explanation">
              可单人完成，无需招募受访者、到场、专用设备或企业数据。
              {filter.plan === "month" && "四周仅指最小验证。"}
            </span>
          )}
          {filter.plan && !!works.length && (
            <button
              className="text-link plan-handoff"
              onClick={() => {
                const { field, industry, level, plan } = filter
                ask({ filters: { field, industry, level, plan } })
              }}
            >
              带入选题助手 <ArrowUpRight size={15} />
            </button>
          )}
          {!!works.length && (
            <button className="text-link" onClick={() => apply({})}>
              清空筛选
            </button>
          )}
        </div>
      )}
      <div role="status" className="sr-only">
        找到 {works.length} 件作品
      </div>
      {works.length ? (
        <Gallery
          works={showPath ? works : works.map(({ work }) => work)}
          source={!!filter.record}
        />
      ) : (
        <Empty title="没有找到匹配的作品">
          <p>可以减少一个条件，或者换个关键词再试。</p>
          <button className="btn primary" onClick={() => apply({})}>
            清空筛选
          </button>
        </Empty>
      )}
      {showFilters && <Filters current={filter} close={() => toggle(false)} finish={apply} />}
    </section>
  )
}
