"use client"
import Link from "next/link"
import { useState, useEffect, useRef } from "react"
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Columns2,
  FolderOpen,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react"
import { CompareButton, Cover, External } from "./common"
import { usePortal } from "./portal"
import { attribution, levels, period, price, sectors, sourceLabels, pathHref } from "@/lib/model"
import { trackNames } from "@/lib/blueprint"
import {
  filterComputing,
  initialFilters,
  resources,
  type ComputingRoute,
  type ComputingFilters,
} from "@/lib/computing"

type Choose = { start: (route: ComputingRoute) => void; pending: boolean }
type CompareProps = Choose & { chosen: ComputingRoute[]; back: () => void }
export function ComputingComparison({ chosen, back, start, pending }: CompareProps) {
  const { shelf, change, revisionIssue } = usePortal()
  const criteria: [string, (r: ComputingRoute) => string][] = [
    ["技术方向", (r) => trackNames[r.track]],
    ["要练什么", (r) => r.item.skills.join("、")],
    [
      "难度与投入",
      (r) => [levels[r.item.level], period(r.item), price(r.item), resources(r.item)].join(" · "),
    ],
    ["首版只做", (r) => r.pattern.features.map((f) => f.name).join("、")],
    ["先不做", (r) => r.pattern.later.name + "。" + r.pattern.later.logic],
    ["怎么实现", (r) => r.pattern.stack + "。" + r.pattern.reason],
    ["边界输入", (r) => r.pattern.edge.input],
    ["预期结果", (r) => r.pattern.edge.expected],
    ["第一周", (r) => r.item.firstWeek],
    ["拿什么验收", (r) => r.item.measure],
    ["风险与退路", (r) => r.item.risk + r.item.fallback],
  ]
  return (
    <>
      <button className="line-link cs-back" onClick={back}>
        <ArrowLeft size={16} />
        继续挑方向
      </button>
      <h2>对比计算机方向</h2>
      <p className="cs-sub">
        和工作台共用 3 个位置。只在这里对照仍可查看的计算机方向，周期和费用为编辑估算。
      </p>
      {shelf.compared.length > chosen.length && (
        <p className="cs-notice">
          另有 {shelf.compared.length - chosen.length} 项属于其他专业或暂无技术示例。
          <Link className="text-link" href="/desk?tab=compare">
            管理全部对比
          </Link>
        </p>
      )}
      {chosen.length < 2 && (
        <p className="cs-notice">
          再选{chosen.length ? "一" : "两"}个方向，看看首版范围和测试方法有什么不同。{" "}
          <button className="text-link" onClick={back}>
            挑选方向
          </button>
        </p>
      )}
      {!!chosen.length && (
        <>
          {chosen.length > 2 && <p className="cs-mobile tip">左右滑动表格，查看另外的方向。</p>}
          <div className="cs-matrix" tabIndex={0} role="region" aria-label="技术方向对照表">
            <table>
              <thead>
                <tr>
                  <td>选题</td>
                  {chosen.map((r) => (
                    <th scope="col" key={r.item.id}>
                      <div>
                        <Link href={pathHref(r.item)}>{r.item.title}</Link>
                        <button
                          className="circle"
                          aria-label={"从对比移除" + r.item.title}
                          onClick={() => change({ type: "compare", id: r.item.id, on: false })}
                        >
                          <X size={16} />
                        </button>
                      </div>
                      <button
                        className="btn primary"
                        disabled={pending || !!revisionIssue}
                        onClick={() => start(r)}
                        aria-label={"选这个方向 · " + r.item.title}
                      >
                        选这个
                        <ArrowRight size={15} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {criteria.map(([name, get]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {chosen.map((r) => (
                      <td key={r.item.id}>{get(r)}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">真实作品</th>
                  {chosen.map((r) => (
                    <td key={r.item.id}>
                      <Link className="text-link" href={pathHref(r.item)}>
                        {r.work.title}
                      </Link>
                      <p className="tip">{sourceLabels[r.work.source]}</p>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}

function Constraints({
  filters: f,
  apply,
}: {
  filters: ComputingFilters
  apply: (value: Partial<ComputingFilters>) => void
}) {
  return (
    <div className="cs-limits">
      <label>
        行业场景
        <select value={f.industry} onChange={(e) => apply({ industry: e.target.value })}>
          <option value="">全部行业</option>
          {Object.entries(sectors).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        可用时间
        <select value={f.weeks} onChange={(e) => apply({ weeks: Number(e.target.value) })}>
          <option value={0}>不限周期</option>
          {[4, 5, 6, 7, 8].map((t) => (
            <option key={t} value={t}>
              {t} 周
            </option>
          ))}
        </select>
      </label>
      <label>
        难度上限
        <select value={f.level} onChange={(e) => apply({ level: Number(e.target.value) })}>
          <option value={0}>不限难度</option>
          <option value={1}>入门</option>
          <option value={2}>进阶及以下</option>
        </select>
      </label>
      <label className="cs-tick">
        <input
          type="checkbox"
          checked={f.basic}
          onChange={(e) => apply({ basic: e.target.checked })}
        />
        单人、普通电脑、无额外预算
      </label>
      <p className="tip">按编辑估算的最短周期筛选。4 周只做最小验证，可交付范围请与导师确认。</p>
    </div>
  )
}

export function Trace({
  input,
  module,
  expected,
}: {
  input: string
  module: string
  expected: string
}) {
  return (
    <dl className="cs-trace">
      <div>
        <dt>输入</dt>
        <dd>{input || "写一组具体输入"}</dd>
      </div>
      <div>
        <dt>
          <ArrowRight aria-hidden="true" size={15} />
          处理模块
        </dt>
        <dd>{module || "安排负责模块"}</dd>
      </div>
      <div>
        <dt>
          <ArrowRight aria-hidden="true" size={15} />
          预期结果
        </dt>
        <dd>{expected || "写下判断依据"}</dd>
      </div>
    </dl>
  )
}
function Inspector({
  route: r,
  start,
  pending,
  compare,
  count,
}: { route: ComputingRoute; compare: () => void; count: number } & Choose) {
  const { shelf, revisionIssue } = usePortal()
  const { item: d, pattern: p, work: w } = r
  const [sample, setSample] = useState<"normal" | "edge" | "invalid">("edge")
  const primary = p.features[0]
  const io = sample === "normal" ? primary : p[sample]
  return (
    <article
      className="cs-reader"
      aria-label="方向详解"
      id="cs-reader"
      tabIndex={-1}
      data-cs-route={d.id}
    >
      <div className="cs-reader-title">
        <div>
          <h3>{d.title}</h3>
          <p className="tip">
            {trackNames[r.track]} · {levels[d.level]} · {period(d)} · {resources(d)}
          </p>
        </div>
        <Link href={pathHref(d)} className="cs-thumb" aria-label={"阅读作品" + w.title}>
          <Cover work={w} kind="small" />
        </Link>
      </div>
      <p className="cs-question">{d.question}</p>
      <div className="cs-demo">
        <div>
          <strong>测试示例</strong>
          <div role="group" aria-label="样例类型">
            {(["normal", "edge", "invalid"] as const).map((k, i) => (
              <button key={k} aria-pressed={k === sample} onClick={() => setSample(k)}>
                {["常规", "边界", "异常"][i]}
              </button>
            ))}
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <Trace input={io.input} module={primary.module} expected={io.expected} />
        </div>
        <p className="tip">这是编辑拟定的测试，实际结果需要你运行程序验证。</p>
      </div>
      <div className="cs-actions">
        <button
          className="btn primary"
          disabled={pending || !!revisionIssue}
          onClick={() => start(r)}
        >
          {pending ? "正在核对来源…" : "用这个方向设计"}
          <ArrowRight size={16} />
        </button>
        <CompareButton item={d} />
        {count > 0 && (
          <button className="text-link" onClick={compare}>
            查看对比（{count}）
          </button>
        )}
      </div>
      {shelf.compared.length === 3 && !shelf.compared.includes(d.id) && (
        <div className="tip">
          对比已满。
          <Link className="text-link" href="/desk?tab=compare">
            管理全部对比
          </Link>
        </div>
      )}
      <dl className="cs-facts">
        <div>
          <dt>首版范围</dt>
          <dd>{d.scope}</dd>
        </div>
        <div>
          <dt>技术建议</dt>
          <dd>
            {p.stack}
            <p>{p.reason}</p>
          </dd>
        </div>
        <div>
          <dt>怎样验证</dt>
          <dd>{d.measure}</dd>
        </div>
        <div>
          <dt>先做什么</dt>
          <dd>{d.firstWeek}</dd>
        </div>
      </dl>
      <details className="cs-more">
        <summary>
          原作出处与选题边界
          <ChevronDown size={16} />
        </summary>
        <p>
          {sourceLabels[w.source]} · {attribution(w)}
        </p>
        <External href={w.url}>{w.original}</External>
        <p>{w.guide?.boundary}</p>
        <p>
          此方向和技术方案由编辑拟定。{d.risk}
          {d.fallback}
        </p>
      </details>
      <div className="cs-footlinks">
        <Link className="text-link" href={pathHref(d)}>
          看原作与试做步骤
          <ArrowRight size={15} />
        </Link>
        <Link className="text-link" href={"/desk?tab=plan&direction=" + d.id}>
          核对个人条件
          <ArrowRight size={15} />
        </Link>
      </div>
    </article>
  )
}

export type BrowseState = { filters: ComputingFilters; selected: string }
export function ComputingBrowser({
  routes,
  chosen,
  state,
  set,
  open,
  start,
  pending,
}: {
  routes: ComputingRoute[]
  chosen: ComputingRoute[]
  state: BrowseState
  set: (value: BrowseState) => void
  open: (view: string) => void
} & Choose) {
  const { shelf } = usePortal()
  const { filters, selected } = state
  const visible = filterComputing(routes, filters)
  const index = visible.findIndex((r) => r.item.id === selected)
  const focus = index === -1 ? 0 : index
  const stale = !!selected && !routes.some((r) => r.item.id === selected)
  const current = stale ? undefined : visible[focus]
  const tracks = [...new Set(routes.map((r) => r.track))]
  const count = [filters.industry, filters.weeks, filters.level, filters.basic].filter(
    Boolean,
  ).length
  const [options, show] = useState(count > 0)
  const list = useRef<HTMLUListElement>(null)
  // Only scroll the index. Following a deep link must not hide the heading.
  useEffect(() => {
    const box = list.current,
      active = box?.querySelector<HTMLButtonElement>("button[aria-pressed=true]")
    if (!box || !active || !box.clientHeight) return
    const { top, bottom } = box.getBoundingClientRect(),
      item = active.getBoundingClientRect()
    if (item.top < top || item.bottom > bottom) box.scrollTop += item.top - top
  }, [current, focus, visible.length])
  function apply(change: Partial<ComputingFilters>) {
    const next = { ...filters, ...change }
    const rows = filterComputing(routes, next)
    set({
      filters: next,
      selected: rows.some((r) => r.item.id === selected) ? selected : (rows[0]?.item.id ?? ""),
    })
  }
  const pick = (id: string) => set({ filters, selected: id })
  const clear = () => set({ filters: initialFilters, selected: "" })
  const compare = () => open("compare")
  return (
    <>
      <div className="cs-head cs-browse-head">
        <div>
          <h2>计算机毕设</h2>
          <p className="cs-sub">
            {new Set(routes.map((r) => r.work.id)).size} 件公开作品，{routes.length}{" "}
            个编辑方向。从作品或自拟题目开始，评审方案后逐步建表、开发和验收。
          </p>
        </div>
        <div className="cs-actions">
          {!!chosen.length && (
            <button className="btn secondary" onClick={compare}>
              <Columns2 size={17} />
              技术对比 {chosen.length}
            </button>
          )}
          {!!shelf.designs.length && (
            <button className="btn secondary" onClick={() => open("mine")}>
              <FolderOpen size={17} />
              我的方案 {shelf.designs.length}
            </button>
          )}
          <button className="btn primary cs-own" onClick={() => open("new")}>
            <Plus size={18} />
            自拟题目
          </button>
        </div>
      </div>
      {stale && (
        <div role="alert" className="cs-notice">
          原选方向暂时没有可用的技术示例。请另选方向或自拟题目。
          <button className="text-link" onClick={clear}>
            查看可选方向
          </button>
        </div>
      )}
      <div className="options cs-tracks" role="group" aria-label="技术方向">
        <button
          className="choice"
          aria-pressed={!filters.track}
          onClick={() => apply({ track: "" })}
        >
          全部
        </button>
        {tracks.map((k) => (
          <button
            className="choice"
            key={k}
            aria-pressed={filters.track === k}
            onClick={() => apply({ track: k })}
          >
            {trackNames[k]}
          </button>
        ))}
      </div>
      <div className="cs-split">
        <div className="cs-index">
          <div className="cs-filterbar">
            <label className="cs-query">
              <Search aria-hidden="true" size={18} />
              <input
                type="search"
                placeholder="搜题目、场景或技术栈"
                aria-label="搜索计算机方向"
                value={filters.q}
                maxLength={60}
                onChange={(e) => apply({ q: e.target.value })}
              />
            </label>
            <button
              className="btn secondary"
              aria-expanded={options}
              onClick={() => show(!options)}
            >
              <SlidersHorizontal size={16} />
              筛选{count > 0 ? " " + count : ""}
            </button>
          </div>
          {options && <Constraints filters={filters} apply={apply} />}
          <div className="cs-results">
            <span role="status">
              可选 {visible.length} 个方向
              <span className="cs-inline-source"> · 由编辑根据公开作品拟定</span>
            </span>
            {(count > 0 || filters.q || filters.track) && (
              <button className="text-link" onClick={clear}>
                清空筛选
              </button>
            )}
          </div>
          {!!visible.length && (
            <>
              <div className="cs-mobile cs-jump">
                <select
                  aria-label="切换计算机方向"
                  value={current?.item.id ?? ""}
                  onChange={(e) => pick(e.target.value)}
                >
                  {!current && <option value="">请选择方向</option>}
                  {visible.map((r) => (
                    <option key={r.item.id} value={r.item.id}>
                      {r.item.title}
                    </option>
                  ))}
                </select>
                <button
                  className="circle secondary"
                  aria-label="上一个方向"
                  disabled={!focus}
                  onClick={() => pick(visible[focus - 1].item.id)}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  className="circle secondary"
                  aria-label="下一个方向"
                  disabled={focus === visible.length - 1}
                  onClick={() => pick(visible[focus + 1].item.id)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
              {current && (
                <button
                  className="cs-skip"
                  onClick={() => document.getElementById("cs-reader")?.focus()}
                >
                  跳至所选方向详解
                </button>
              )}
              <ul ref={list} className="cs-topics" aria-label="可选方向">
                {visible.map(({ item: d, work, track }) => (
                  <li key={d.id}>
                    <button
                      aria-pressed={d.id === current?.item.id}
                      aria-controls={current ? "cs-reader" : undefined}
                      onClick={(e) => {
                        pick(d.id)
                        if (!e.detail)
                          requestAnimationFrame(() => document.getElementById("cs-reader")?.focus())
                      }}
                    >
                      <div>
                        <strong>{d.title}</strong>
                        <span>
                          {sectors[work.industry]} · {trackNames[track]} · {levels[d.level]} ·{" "}
                          {period(d)}
                        </span>
                      </div>
                      {shelf.compared.includes(d.id) ? (
                        <span className="cs-flag">
                          <Check size={16} />
                          已选对比
                        </span>
                      ) : (
                        <ChevronRight size={17} />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {current ? (
          <Inspector
            route={current}
            key={current.item.id}
            start={start}
            pending={pending}
            compare={compare}
            count={chosen.length}
          />
        ) : (
          !stale && (
            <div className="cs-empty">
              <h3>{routes.length ? "没有同时满足这些条件的方向" : "暂无已核对的技术方向"}</h3>
              <p className="cs-sub">
                {routes.length
                  ? "可以减少一个筛选条件，或从自己的问题开始。"
                  : "你仍可自拟题目，编辑和保存自己的方案。"}
              </p>
              <div className="cs-actions">
                <button className="btn primary" onClick={() => open("new")}>
                  开始自拟题目
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </>
  )
}
