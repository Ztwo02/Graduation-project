"use client"
import { assistance } from "@/lib/shelf"
import { useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { Bookmark, X, Check, Columns2, ArrowUpRight, Sparkles, ArrowRight } from "lucide-react"
import { studyDraft } from "@/lib/shelf"
import type { ExhibitHit } from "@/lib/match"
import { usePortal } from "./portal"
import {
  fields,
  sourceLabels,
  sectors,
  type Work,
  type Direction,
  attribution,
  pathHref,
  period,
} from "@/lib/model"

export function Dialog({
  title,
  children,
  onClose,
  wide = false,
  styleName = "panel",
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  styleName?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function dismiss() {
    if (
      document.documentElement.dataset.input !== "pointer" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      onClose()
      return
    }
    if (!ref.current || ref.current.dataset.leaving) return
    ref.current.dataset.leaving = "true"
    timer.current = setTimeout(onClose, 155)
  }
  useEffect(() => {
    const el = ref.current!
    const prev = document.activeElement
    el.showModal()
    return () => {
      clearTimeout(timer.current)
      el.close()
      if (prev instanceof HTMLElement && prev.isConnected) prev.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={styleName + (wide ? " wide" : "")}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target !== ref.current) return
        const b = ref.current!.getBoundingClientRect()
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
          dismiss()
      }}
    >
      <div className="panel-heading">
        <h2>{title}</h2>
        <button className="circle close" aria-label="关闭" onClick={dismiss}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="line-link" target="_blank" rel="noopener noreferrer" href={href}>
      {children}
      <ArrowUpRight size={17} />
    </a>
  )
}

export function Cover({
  work,
  kind = "tile",
  eager = false,
}: {
  work: Pick<Work, "id" | "feature">
  kind?: "hero" | "tile" | "small" | "full"
  eager?: boolean
}) {
  const base = "/covers/" + work.id
  const w = work.feature ? 2172 : 1100
  const mini = work.feature ? 1278 : 560
  const sizes =
    kind === "hero"
      ? "(max-width:700px) 900px, 100vw"
      : kind === "small"
        ? "130px"
        : kind === "tile"
          ? "(max-width:700px) 49vw, (max-width:1020px) 33vw, 24vw"
          : "(max-width:850px) 100vw, 62vw"
  return (
    <img
      src={base + ".webp"}
      srcSet={base + "-sm.webp " + mini + "w, " + base + ".webp " + w + "w"}
      alt=""
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      decoding={eager ? "sync" : "async"}
      fetchPriority={eager ? "high" : undefined}
      className={"cover cover-" + work.id}
      width={w}
      height={work.feature ? 724 : 825}
    />
  )
}

export function BookmarkButton({
  work,
  className = "",
  label = false,
  onAdd,
}: {
  work: Work
  className?: string
  label?: boolean
  onAdd?: () => void
}) {
  const { shelf, storage, change } = usePortal()
  const saved = shelf.saved.includes(work.id)
  const action = saved ? "取消收藏" : "收藏"
  return (
    <button
      type="button"
      className={className + " save-button"}
      aria-label={(label && saved ? "已收藏，点击取消收藏" : action) + "《" + work.title + "》"}
      title={action}
      aria-pressed={saved}
      disabled={storage === "reading"}
      onClick={() => {
        if (!saved) onAdd?.()
        change({ type: "save", id: work.id, on: !saved })
      }}
    >
      <Bookmark size={20} fill={saved ? "currentColor" : "none"} />
      {label && (saved ? "已收藏" : "收藏")}
    </button>
  )
}
export function CompareButton({ item, onAdd }: { item: Direction; onAdd?: () => void }) {
  const { shelf, storage, change } = usePortal()
  const active = shelf.compared.includes(item.id)
  return (
    <button
      type="button"
      className="btn secondary"
      onClick={() => {
        if (!active && shelf.compared.length < 3) onAdd?.()
        change({ type: "compare", id: item.id, on: !active })
      }}
      disabled={storage === "reading"}
      aria-pressed={active}
    >
      {active ? <Check size={17} /> : <Columns2 size={17} />}
      {active ? "移出对比" : "加入对比"}
    </button>
  )
}
export function DeskLink({ item, onNavigate }: { item: Direction; onNavigate?: () => void }) {
  const { shelf, change, storage } = usePortal()
  function start() {
    if (onNavigate) return onNavigate()
    if (item.route && storage !== "reading" && !shelf.drafts[item.id]) {
      change({
        type: "start",
        id: item.id,
        value: studyDraft(item, assistance(shelf, item.id)),
      })
    }
  }
  return (
    <Link className="btn primary" href={"/desk?tab=brief&direction=" + item.id} onNavigate={start}>
      写讨论单
      <ArrowRight size={17} />
    </Link>
  )
}
export function AskButton({
  work,
  industry,
  className = "btn primary",
  text = "AI 选题",
}: {
  work?: Work
  industry?: string
  className?: string
  text?: string
}) {
  const { ask } = usePortal()
  return (
    <button type="button" className={className} onClick={() => ask({ focus: work?.id, industry })}>
      <Sparkles size={18} />
      {text}
    </button>
  )
}
export function Gallery({
  works,
  source = false,
}: {
  works: (Work | ExhibitHit)[]
  source?: boolean
}) {
  return (
    <div className="gallery">
      {works.map((item) => {
        const { work, direction: d } = "work" in item ? item : { work: item, direction: undefined }
        return (
          <article data-work={work.id} className="tile" key={work.id}>
            <Link className="tile-link" href={d ? pathHref(d, false) : "/works/" + work.id}>
              <div className="tile-image">
                <Cover work={work} />
              </div>
              <h3>{work.title}</h3>
              <p>
                {attribution(work)}
                <span aria-hidden="true">·</span>
                {source || work.source === "author" ? sourceLabels[work.source] : work.tags[0]}
              </p>
              {d && (
                <div className="tile-plan">
                  <span>{period(d)}</span>
                  {d.title}
                </div>
              )}
              <span className="sr-only">
                {fields[work.field]}，{sectors[work.industry]}
                {!source && work.source === "university" ? "，" + sourceLabels.university : ""}
              </span>
            </Link>
            <BookmarkButton work={work} className="tile-save circle" />
          </article>
        )
      })}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  )
}
