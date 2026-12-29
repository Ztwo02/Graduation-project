"use client"
import { useMemo, useState, useEffect, useRef, useSyncExternalStore } from "react"
import { useSearchParams } from "next/navigation"
import dynamic from "next/dynamic"
import { ArrowLeft, ArrowRight, Copy, Plus, Trash2 } from "lucide-react"
import { inspectDesign, parts, type Part } from "@/lib/design-review"
import {
  computingRoutes,
  findReference,
  initialFilters,
  isTrack,
  patternBlueprint,
  type ComputingRoute,
} from "@/lib/computing"
import {
  copyBlueprint,
  ownBlueprint,
  trackNames,
  type Blueprint,
  type Track,
} from "@/lib/blueprint"
import { guidance } from "@/lib/technical-guidance"
import { unchanged } from "@/lib/projects"
import { creditFor } from "@/lib/services"
import { ComputingBrowser, ComputingComparison } from "./cs-browser"
import { Dialog } from "./common"
import { locationPart, watch, openView } from "./cs-navigation"
import { usePortal } from "./portal"

const Editor = dynamic(() => import("./cs-editor"), {
  loading: () => (
    <p role="status" className="tip">
      正在打开技术方案…
    </p>
  ),
})
function edit(key: string, part: Part = "idea") {
  openView("edit/" + key + "/" + part)
}
function back() {
  openView("")
}

function NewTopic({ save, initialTrack }: { save: (b: Blueprint) => void; initialTrack: Track }) {
  const [title, setTitle] = useState("")
  const [track, setTrack] = useState<Track>(initialTrack)
  const [error, report] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="cs-new">
      <button className="line-link cs-back" onClick={back}>
        <ArrowLeft size={16} />
        返回技术方向
      </button>
      <h2>从自己的题目开始</h2>
      <p className="cs-sub">先写一个想法就够了。之后可以改名、换技术、加参考作品。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) {
            report(true)
            input.current?.focus()
            return
          }
          save(ownBlueprint(title, track))
        }}
      >
        <label className="cs-field">
          暂定题目
          <input
            ref={input}
            maxLength={90}
            value={title}
            aria-invalid={error}
            placeholder="例如，让社团借设备时看得见空闲时段"
            onChange={(e) => {
              setTitle(e.target.value)
              report(false)
            }}
          />
        </label>
        {error && (
          <p className="cs-error" role="alert">
            写下一句想解决的问题，题目可以稍后修改。
          </p>
        )}
        <fieldset>
          <legend>想练哪类技术？</legend>
          <div className="options">
            {Object.entries(trackNames).map(([k, v]) => (
              <button
                type="button"
                key={k}
                className="choice"
                aria-pressed={track === k}
                onClick={() => setTrack(k as Track)}
              >
                {v}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="cs-notice" aria-live="polite">
          {guidance[track].question}
        </p>
        <button className="btn primary" type="submit">
          创建技术方案
          <ArrowRight size={16} />
        </button>
      </form>
    </div>
  )
}
function MyDesigns({
  routes,
  save,
}: {
  routes: ComputingRoute[]
  save: (b: Blueprint, copiedFrom?: string) => void
}) {
  const { shelf, change, say } = usePortal()
  const [deleting, remove] = useState<string>()
  const target = shelf.designs.find((b) => b.key === deleting)
  return (
    <>
      <button className="line-link cs-back" onClick={back}>
        <ArrowLeft size={16} />
        挑选技术方向
      </button>
      <div className="cs-head">
        <div>
          <h2>我的技术方案</h2>
          <p className="cs-sub">复制会保留技术方案和用例，首周进度与实施记录从头开始。</p>
        </div>
        <button className="btn primary" onClick={() => openView("new")}>
          <Plus size={17} />
          自拟题目
        </button>
      </div>
      {!shelf.designs.length && (
        <p className="cs-notice">还没有方案。你可以从自己的题目开始，也可以选一个技术方向。</p>
      )}
      <ul className="cs-sheets">
        {shelf.designs.map((b) => {
          const review = inspectDesign(b)
          const ref = b.origin ?? b.reading
          const available = !ref || findReference(routes, ref)
          return (
            <li key={b.key}>
              <div>
                <button className="cs-resume" onClick={() => edit(b.key)}>
                  {b.overview.title.trim() || "未命名方案"}
                  <ArrowRight size={17} />
                </button>
                <p className="tip">
                  {trackNames[b.track]} · {b.origin ? "从作品开始" : "自拟题目"} ·
                  已写用例的首版功能 {review.covered}/{review.core.length} · 首周已做{" "}
                  {b.week.filter((t) => t.done).length}/{b.week.length}
                </p>
                {!available && (
                  <p className="cs-error">参考作品需重新核对，保留内容，暂停引用导出。</p>
                )}
              </div>
              <div className="cs-actions">
                <button className="btn secondary" onClick={() => edit(b.key, "review")}>
                  方案评审
                </button>
                <button className="line-link" onClick={() => edit(b.key, "build")}>
                  {shelf.builds[b.key] ? "继续实施" : "实施指导"}
                </button>
                <button className="line-link" onClick={() => edit(b.key, "preview")}>
                  预览方案
                </button>
                <button className="line-link" onClick={() => save(copyBlueprint(b), b.key)}>
                  <Copy size={15} />
                  复制一份
                </button>
                <button className="text-link erase" onClick={() => remove(b.key)}>
                  <Trash2 size={15} />
                  删除
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {target && (
        <Dialog
          title="删除这份技术方案？"
          styleName="search-panel confirm-panel"
          onClose={() => remove(undefined)}
        >
          <p>
            「{target.overview.title || "未命名方案"}
            」的模块、用例、首周勾选、评审修改记录和实施验收资料会一并删除，无法恢复。原定制方案和其他记录不受影响。
          </p>
          <div className="actions">
            <button className="btn secondary" onClick={() => remove(undefined)}>
              取消
            </button>
            <button
              className="btn danger"
              onClick={() => {
                change({ type: "deleteDesign", key: target.key })
                remove(undefined)
                say("已删除这份技术方案")
              }}
            >
              确认删除
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

export default function Computing() {
  const { catalog, shelf, change, verify, revisionIssue, storage } = usePortal()
  const params = useSearchParams()
  const routes = useMemo(() => computingRoutes(catalog), [catalog])
  const requested = params.get("direction") ?? ""
  const fragment = useSyncExternalStore(watch, locationPart, () => "")
  const [page, key, part] = fragment.split("/")
  const [state, set] = useState({ selected: requested, filters: initialFilters })
  const [pending, wait] = useState(false)
  const root = useRef<HTMLElement>(null)
  const selected = routes.find((r) => r.item.id === requested)
  const current = shelf.designs.find((s) => s.key === key)
  const project = shelf.projects.find((p) => p.key === key)
  const chosen = shelf.compared.flatMap((id) => routes.filter((r) => r.item.id === id))
  const jump = useRef<((root: HTMLElement) => HTMLElement | null) | undefined>(undefined)
  const last = useRef("")
  useEffect(() => {
    if (fragment === last.current) return
    last.current = fragment
    if (!fragment || fragment === "browse") window.scrollTo({ top: 0, behavior: "instant" })
    const el = root.current
    if (!el) return
    const destination = jump.current?.(el)
    jump.current = undefined
    if (destination) {
      destination.focus({ preventScroll: true })
      destination.scrollIntoView({ block: "center", behavior: "instant" })
      return
    }
    if (part === "build" && page === "edit") {
      const title = el.querySelector<HTMLElement>(".cs-edit-body > h3")
      if (title) {
        title.focus({ preventScroll: true })
        const entry = window.matchMedia("(max-width:840px)").matches ? title : el
        entry.scrollIntoView({ block: "start", behavior: "instant" })
        return
      }
    }
    el.focus({ preventScroll: true })
    if (fragment && fragment !== "browse")
      el.scrollIntoView({ block: "start", behavior: "instant" })
  }, [fragment, page, part])
  function save(b: Blueprint, copiedFrom?: string) {
    if (storage === "reading") return
    change({ type: "createDesign", value: b, copiedFrom })
    edit(b.key)
  }
  async function start(r: ComputingRoute, carry = false) {
    if (pending) return
    wait(true)
    const url = location.href
    try {
      if (!(await verify()) || !root.current || url !== location.href) return
      const b = patternBlueprint(r)
      if (carry) {
        if (!project || !unchanged(project, r.item)) return
        const { decision, choice, aided } = project
        b.overview.title = decision.subject + " · " + choice
        b.overview.goal =
          "以" + decision.subject + "为例，" + r.item.studio!.choices[decision.focus].question
        b.overview.difference = [decision.aim, decision.criterion].filter(Boolean).join("。")
        if (aided)
          b.overview.aiUse = "使用" + creditFor(aided) + "辅助选题或复盘，具体用途由本人核对。"
      }
      save(b)
    } finally {
      wait(false)
    }
  }
  const missing = (
    <div className="cs-empty">
      <h2>这份方案在当前浏览器中不可用</h2>
      <p className="cs-sub">可能已删除或来自其他设备。链接不会携带方案内容。</p>
      <button className="text-link" onClick={() => openView("mine")}>
        查看本机方案
        <ArrowRight size={15} />
      </button>
    </div>
  )
  return (
    <section className="cs-workspace" aria-label="计算机毕设设计区" ref={root} tabIndex={-1}>
      {page === "edit" ? (
        current ? (
          <Editor
            key={current.key}
            b={current}
            routes={routes}
            part={Object.hasOwn(parts, part) ? (part as Part) : "idea"}
            changePart={(p, locate) => {
              jump.current = locate
              edit(current.key, p)
            }}
            back={back}
            mine={() => openView("mine")}
          />
        ) : (
          missing
        )
      ) : page === "new" ? (
        <NewTopic
          save={save}
          initialTrack={isTrack(state.filters.track) ? state.filters.track : "other"}
        />
      ) : page === "mine" ? (
        <MyDesigns routes={routes} save={save} />
      ) : page === "compare" ? (
        <ComputingComparison chosen={chosen} start={start} pending={pending} back={back} />
      ) : page === "from" ? (
        selected && project && unchanged(project, selected.item) ? (
          <div className="cs-new">
            <button className="line-link cs-back" onClick={back}>
              <ArrowLeft size={16} />
              只看技术方向
            </button>
            <h2>沿用自己的定制选题</h2>
            <p className="cs-sub">
              新建一份独立技术方案，按「{selected.item.title}
              」的编辑示例起步。请核对功能和用例是否适合自己的题目。
            </p>
            <dl className="cs-facts">
              <div>
                <dt>题目</dt>
                <dd>
                  {project.decision.subject} · {project.choice}
                </dd>
              </div>
              {project.decision.aim && (
                <div>
                  <dt>我的考虑</dt>
                  <dd>{project.decision.aim}</dd>
                </div>
              )}
              {project.decision.criterion && (
                <div>
                  <dt>判断依据</dt>
                  <dd>{project.decision.criterion}</dd>
                </div>
              )}
            </dl>
            <p className="cs-notice">
              只沿用上面列出的内容和已有的 AI 辅助标记。试做笔记、复盘和导师反馈留在原方案。
            </p>
            <button
              className="btn primary"
              disabled={pending || !!revisionIssue}
              onClick={() => start(selected, true)}
            >
              确认并创建设计
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          missing
        )
      ) : (
        <ComputingBrowser
          routes={routes}
          chosen={chosen}
          state={state}
          set={set}
          open={openView}
          start={start}
          pending={pending}
        />
      )}
    </section>
  )
}
