"use client"
import { assistance } from "@/lib/shelf"
import { useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useSearchParams, useRouter } from "next/navigation"
import { ArrowRight, ChevronDown, Trash2, X } from "lucide-react"
import { usePortal } from "./portal"
import { returnToDirections } from "./cs-navigation"
import { ExportButton } from "./export"
import { BookmarkButton, CompareButton, Cover, DeskLink, Dialog, Empty, External } from "./common"
import {
  directionsFor,
  pathHref,
  primary,
  resourceLabels,
  levels,
  period,
  price,
  attribution,
  sourceLabels,
  type Direction,
} from "@/lib/model"
import { milestones, type BriefPlan } from "@/lib/brief-plan"
import { formFields, draftFor, noteLimit, type Draft } from "@/lib/shelf"

function Erase({ direction }: { direction?: string }) {
  const { change } = usePortal()
  const [confirm, setConfirm] = useState(false)
  const text = direction ? "清除这份草稿" : "清空本机内容"
  return (
    <>
      <button className="text-link erase" onClick={() => setConfirm(true)}>
        <Trash2 size={15} />
        {text}
      </button>
      {confirm && (
        <Dialog
          title={text + "？"}
          styleName="search-panel confirm-panel"
          onClose={() => setConfirm(false)}
        >
          <p>
            {direction
              ? "清除后将恢复为初始建议，其他方向的草稿会保留。"
              : "将清除本站保存的定制方案、技术方案、实施与验收记录、试做记录、复盘草稿、导师反馈、进度、收藏、笔记、对比和讨论单。请同时关闭其他标签页。已导出的文件不受影响。"}
            此操作无法撤销。
          </p>
          <div className="actions">
            <button className="btn secondary" onClick={() => setConfirm(false)}>
              取消
            </button>
            <button
              className="btn danger"
              onClick={() => {
                change(direction ? { type: "discard", id: direction } : { type: "reset" })
                setConfirm(false)
              }}
            >
              确认清除
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

function NoItems({ mode }: { mode: "saved" | "compare" | "drafts" }) {
  const messages = {
    saved: ["还没有收藏作品", "看到喜欢的作品，点击书签就能加入灵感清单。"],
    compare: ["还没有对比方向", "从作品详情、收藏或选题助手中加入方向，最多可同时比较三个。"],
    drafts: ["先选一个方向", "在作品详情中点击“写讨论单”，或从收藏和对比中挑一个方向开始。"],
  }
  return (
    <Empty title={messages[mode][0]}>
      <p>{messages[mode][1]}</p>
      <Link href="/#exhibits" className="btn primary">
        探索作品
        <ArrowRight size={16} />
      </Link>
    </Empty>
  )
}

function ShelfItems() {
  const [chosen, choose] = useState<Record<string, string>>({})
  const { shelf, change, catalog } = usePortal()
  const hidden = Object.keys(shelf.notes).filter((id) => !shelf.saved.includes(id))
  return (
    <>
      {shelf.saved.length === 0 ? (
        <NoItems mode="saved" />
      ) : (
        <>
          <div className="desk-head">
            <div>
              <h2>灵感清单</h2>
              <p>每件作品记下一点想借鉴的做法。笔记只保存在此浏览器。</p>
            </div>
            <ExportButton />
          </div>
          <div className="saved-list">
            {shelf.saved.map((id) => {
              const work = catalog.works.find((w) => w.id === id)
              if (!work)
                return (
                  <div className="unavailable" key={id}>
                    这件作品已暂停收录
                    <button
                      className="text-link"
                      onClick={() => change({ type: "save", id, on: false })}
                    >
                      移除收藏
                    </button>
                  </div>
                )
              const paths = directionsFor(catalog, work)
              const d =
                paths.find((p) => p.id === chosen[id]) ??
                paths.find((p) => shelf.drafts[p.id]) ??
                paths[0]
              const url = d ? pathHref(d, false) : "/works/" + id
              const note = shelf.notes[id] ?? ""
              return (
                <article data-saved={id} key={id}>
                  <div className="save-visual">
                    <Link href={url} aria-label={"查看" + work.title}>
                      <Cover work={work} kind="small" />
                    </Link>
                    <BookmarkButton work={work} className="tile-save circle" />
                  </div>
                  <div className="save-summary">
                    <h3>
                      <Link href={url}>{work.title}</Link>
                    </h3>
                    <p className="save-meta">
                      {attribution(work)} · {sourceLabels[work.source]}
                    </p>
                    {d && paths.length > 1 ? (
                      <label className="select-direction saved-direction">
                        <select
                          aria-label={"选择《" + work.title + "》的方向"}
                          value={d.id}
                          onChange={(e) => choose({ ...chosen, [id]: e.target.value })}
                        >
                          {paths.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={17} aria-hidden="true" />
                      </label>
                    ) : (
                      <p>{d?.title ?? "方向暂待核对"}</p>
                    )}
                    {d && (
                      <div className="actions">
                        <CompareButton item={d} />
                        <DeskLink item={d} />
                      </div>
                    )}
                  </div>
                  <label className="note">
                    <span>
                      灵感笔记
                      <small>
                        {note.length} / {noteLimit}
                      </small>
                    </span>
                    <textarea
                      aria-label={"关于" + work.title + "的灵感笔记"}
                      placeholder="我想借鉴的做法，或还需要查证的细节…"
                      rows={3}
                      value={note}
                      maxLength={noteLimit}
                      onChange={(e) => change({ type: "note", id, value: e.target.value })}
                    />
                  </label>
                </article>
              )
            })}
          </div>
        </>
      )}
      {hidden.length > 0 && (
        <details className="archived">
          <summary>取消收藏后保留的笔记（{hidden.length}）</summary>
          {hidden.map((id) => {
            const w = catalog.works.find((w) => w.id === id)
            return (
              <article key={id}>
                <h3>{w?.title ?? "暂停收录的作品"}</h3>
                <p>{shelf.notes[id]}</p>
                <div className="actions">
                  {w && (
                    <button
                      className="text-link"
                      onClick={() => change({ type: "save", id, on: true })}
                    >
                      恢复收藏
                    </button>
                  )}
                  <button
                    className="text-link"
                    onClick={() => change({ type: "note", id, value: "" })}
                  >
                    移除这条笔记
                  </button>
                </div>
              </article>
            )
          })}
        </details>
      )}
    </>
  )
}

function Comparison() {
  const { catalog, shelf, change } = usePortal()
  if (!shelf.compared.length) return <NoItems mode="compare" />
  return (
    <>
      <div className="desk-head">
        <div>
          <h2>方向对比</h2>
          <p>从最小范围、验证和资源限制判断可行性。周期与费用为策展估算。</p>
        </div>
        {shelf.compared.some((id) =>
          catalog.directions.some((d) => d.id === id && primary(catalog, d).field === "software"),
        ) && (
          <Link className="btn secondary" href="/desk?tab=cs#cs-compare">
            对比计算机方案
            <ArrowRight size={16} />
          </Link>
        )}
        <Link className="line-link" href="/#exhibits">
          继续挑选
          <ArrowRight size={16} />
        </Link>
      </div>
      <div className="comparison">
        {shelf.compared.map((id) => {
          const d = catalog.directions.find((a) => a.id === id)
          if (!d)
            return (
              <div key={id} className="unavailable">
                引用已暂停
                <button
                  className="text-link"
                  onClick={() => change({ type: "compare", id, on: false })}
                >
                  移除方向
                </button>
              </div>
            )
          const w = primary(catalog, d)
          return (
            <article key={id} data-compare={id}>
              <div className="compare-hero">
                <Cover work={w} />
                <button
                  aria-label={"从对比移除" + d.title}
                  className="circle"
                  onClick={() => change({ type: "compare", id, on: false })}
                >
                  <X size={19} />
                </button>
              </div>
              <h3>{d.title}</h3>
              <Link className="text-link" href={pathHref(d)}>
                {w.title}
              </Link>
              <dl>
                {[
                  [
                    "难度与投入",
                    [levels[d.level], period(d), price(d), d.teamSize + " 人起"].join(" · "),
                  ],
                  [
                    "技能与资源",
                    [...d.skills, ...d.resources.map((r) => resourceLabels[r])].join("、"),
                  ],
                  ["研究问题", d.question],
                  ["最小范围", d.scope],
                  ["预期成果", d.deliverable],
                  ["第一周", d.firstWeek],
                  ["如何验证", d.measure],
                  ["风险与备选", d.risk + d.fallback],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="compare-links">
                <DeskLink item={d} />
                {w.field === "software" && (
                  <Link className="text-link" href={"/desk?tab=cs&direction=" + d.id}>
                    设计技术方案
                    <ArrowRight size={15} />
                  </Link>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}

function PlanPreview({
  item,
  plan,
  schedule,
}: {
  item: Direction
  plan: BriefPlan
  schedule: string
}) {
  const { change, setPlan } = usePortal()
  const [previous, remember] = useState<string>()
  const applied = plan.schedule === schedule
  const [open, toggle] = useState(!applied)
  const update = (value: string) => {
    change({ type: "schedule", id: item.id, before: schedule, value })
    remember(applied ? undefined : schedule)
  }
  return (
    <section className="plan-preview" aria-label="本次选题计划">
      <button
        className="plan-heading"
        type="button"
        aria-expanded={open}
        aria-controls="plan-details"
        onClick={() => toggle(!open)}
      >
        <span>
          {applied ? "本次条件已带入 · " + plan.weeks + " 周建议安排" : "已保留原稿 · 对照本次计划"}
        </span>
        <ChevronDown size={18} />
      </button>
      <div id="plan-details" hidden={!open}>
        {!applied && (
          <p className="plan-old">
            <strong>原稿安排</strong>
            {schedule || "未填写"}
          </p>
        )}
        <p>
          <strong>本次计划</strong>
          {plan.limits}
        </p>
        <ol>
          {milestones(item, plan.weeks).map(({ when, task }) => (
            <li key={when}>
              <span>{when}</span>
              {task}
            </li>
          ))}
        </ol>
        <div className="actions">
          {!applied ? (
            <button type="button" className="btn secondary" onClick={() => update(plan.schedule)}>
              仅更新“时间与资源”
            </button>
          ) : (
            previous !== undefined && (
              <button type="button" className="text-link" onClick={() => update(previous)}>
                撤销本次更新
              </button>
            )
          )}
          <button type="button" className="text-link" onClick={() => setPlan(undefined)}>
            {applied ? "关闭计划提示" : "保留原稿并关闭"}
          </button>
        </div>
      </div>
    </section>
  )
}

function Editor({ item }: { item: Direction }) {
  const { shelf, change, catalog, storage, plan, setPlan } = usePortal()
  const assisted = assistance(shelf, item.id)
  const draft = shelf.drafts[item.id] ?? draftFor(item, assisted)
  const refs = item.workIds.map((id) => catalog.works.find((w) => w.id === id)!)
  const saved = !!shelf.drafts[item.id]
  const write = (key: keyof Draft, value: string) => {
    if (key === "schedule" && plan?.id === item.id) setPlan(undefined)
    change({ type: "draft", id: item.id, field: key, value: { ...draft, [key]: value } })
  }
  return (
    <div className="editor">
      <div className="editor-fields">
        {saved && plan?.id === item.id && (
          <PlanPreview item={item} schedule={draft.schedule} plan={plan} />
        )}
        {formFields.map((f) => {
          const value = draft[f.key]
          const shared = {
            id: "field-" + f.key,
            value,
            placeholder: "placeholder" in f ? f.placeholder : undefined,
            "aria-invalid": value.length > f.limit,
            "aria-describedby": "count-" + f.key,
            onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
              write(f.key, e.target.value),
          }
          return (
            <div key={f.key} className="input-field">
              <div>
                <label htmlFor={shared.id}>{f.label}</label>
                <span id={"count-" + f.key} className={value.length > f.limit ? "invalid" : ""}>
                  {value.length > f.limit ? "导出前请精简 · " : ""}
                  {value.length} / {f.limit}
                </span>
              </div>
              {f.rows === 1 ? (
                <input {...shared} maxLength={5000} />
              ) : (
                <textarea {...shared} rows={f.rows} maxLength={5000} />
              )}
            </div>
          )
        })}
      </div>
      <aside>
        <h3>一页讨论单</h3>
        <p>
          起始文字来自策展建议。请改成自己的想法，注明与原作的差异，并按学院要求记录 AI 使用情况。
        </p>
        {assisted && <p className="tip">本机曾使用{assisted}辅助该方向，导出时会保留这条说明。</p>}
        <Link href={pathHref(item)} className="text-link review-path">
          回看方向与第一周任务
          <ArrowRight size={16} />
        </Link>
        <h4>参考原作</h4>
        <div className="sources">
          {refs.map((w) => (
            <div key={w.id}>
              <External href={w.url}>{w.original}</External>
              <small>
                {w.author} · {sourceLabels[w.source]}
              </small>
            </div>
          ))}
        </div>
        <p className="save-status">
          {storage === "temporary"
            ? "仅当前页面保留"
            : storage === "session"
              ? "仅当前标签页内暂存"
              : saved
                ? "本机草稿 · 自动保存"
                : "修改任一字段后自动保存"}
        </p>
        <ExportButton brief={{ item, draft, assisted }} />
        {saved && <Erase direction={item.id} />}
      </aside>
    </div>
  )
}

function Discussion() {
  const { shelf, catalog } = usePortal()
  const params = useSearchParams()
  const router = useRouter()
  const ids = Array.from(
    new Set([
      ...Object.keys(shelf.drafts),
      ...shelf.compared,
      ...shelf.saved.flatMap((id) =>
        catalog.directions.filter((d) => d.workIds[0] === id).map((d) => d.id),
      ),
    ]),
  )
  const selected = params.get("direction") || ids[0]
  if (!selected) return <NoItems mode="drafts" />
  if (!ids.includes(selected)) ids.unshift(selected)
  const item = catalog.directions.find((d) => d.id === selected)
  const withdrawn = shelf.drafts[selected]
  return (
    <>
      <div className="desk-head">
        <div>
          <h2>导师讨论单</h2>
          <p>每个方向单独保存，切换后可随时回来继续写。</p>
        </div>
        <label className="select-direction">
          <select
            aria-label="切换方向"
            value={selected}
            onChange={(e) =>
              router.push("/desk?tab=brief&direction=" + e.target.value, { scroll: false })
            }
          >
            {ids.map((id) => (
              <option key={id} value={id}>
                {catalog.directions.find((d) => d.id === id)?.title ?? "暂停收录"}
                {shelf.drafts[id] ? " · 草稿" : ""}
              </option>
            ))}
          </select>
          <ChevronDown size={18} />
        </label>
      </div>
      {item ? (
        <Editor key={item.id} item={item} />
      ) : (
        <div className="archived">
          <h3>所选方向的引用已暂停</h3>
          {withdrawn && (
            <>
              <p>你的个人草稿仍然保留，可以复制文字。核对完成前暂停引用和导出。</p>
              <textarea
                rows={12}
                aria-label="历史草稿"
                readOnly
                value={Object.values(withdrawn).join("\n\n")}
              />
              <Erase direction={selected} />
            </>
          )}
          <Link href="/desk?tab=saved" className="btn secondary">
            返回收藏
          </Link>
        </div>
      )}
    </>
  )
}
const Computing = dynamic(() => import("./cs-workspace"), {
  loading: () => (
    <p role="status" className="tip">
      正在整理技术方向…
    </p>
  ),
})
const Planner = dynamic(() => import("./planner"), {
  loading: () => <p role="status">正在准备选题问题…</p>,
})
export function Desk() {
  const params = useSearchParams()
  const { shelf, storage } = usePortal()
  const tab = params.get("tab")
  const section =
    tab === "compare" || tab === "brief" || tab === "plan" || tab === "cs" ? tab : "saved"
  const items = [
    ["plan", "定制方案", shelf.projects.length],
    ["cs", "技术方案", shelf.designs.length],
    ["saved", "我的收藏", shelf.saved.length],
    ["compare", "方向对比", shelf.compared.length],
    ["brief", "讨论单", Object.keys(shelf.drafts).length],
  ] as const
  return (
    <div className={"wrap desk subpage" + (section === "cs" ? " cs-desk" : "")}>
      <div className="desk-title">
        <h1>选题工作台</h1>
        <div>
          <span>
            {storage === "temporary"
              ? "仅当前页面"
              : storage === "session"
                ? "仅当前标签页"
                : "仅保存在本机"}
          </span>
          {(storage === "session" ||
            storage === "temporary" ||
            items.some(([, , count]) => count > 0) ||
            Object.keys(shelf.notes).length > 0 ||
            shelf.aiAssisted.length > 0 ||
            shelf.openaiAssisted.length > 0 ||
            shelf.projects.length > 0) && <Erase />}
        </div>
      </div>
      <nav className="desk-nav" aria-label="工作台功能">
        {items.map(([id, name, n]) => (
          <Link
            key={id}
            aria-current={section === id ? "page" : undefined}
            onNavigate={id === "cs" ? returnToDirections : undefined}
            href={"/desk?tab=" + id}
          >
            {name}
            {n > 0 && <span>{n}</span>}
          </Link>
        ))}
      </nav>
      {storage === "reading" ? (
        <p role="status" className="tip">
          正在读取本机内容…
        </p>
      ) : section === "plan" ? (
        <Planner key={(params.get("direction") ?? "") + "/" + (params.get("work") ?? "")} />
      ) : section === "cs" ? (
        <Computing key={params.get("direction") ?? ""} />
      ) : section === "saved" ? (
        <ShelfItems />
      ) : section === "compare" ? (
        <Comparison />
      ) : (
        <Discussion />
      )}
    </div>
  )
}
