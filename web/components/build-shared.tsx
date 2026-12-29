import { useState, type ReactNode } from "react"
import { ArrowRight, ChevronDown, Trash2 } from "lucide-react"
import type { Blueprint } from "@/lib/blueprint"
import type { Book, BuildEdit } from "@/lib/build-book"
import type { Part } from "@/lib/design-review"
import type { ComputingRoute } from "@/lib/computing"
import { Dialog } from "./common"
import { usePortal } from "./portal"

export const stages = {
  tables: "数据库设计",
  calls: "接口设计",
  work: "分批开发",
  tests: "阶段验收",
} as const
export type Step = keyof typeof stages | "share" | "map"
export type Source = {
  b: Blueprint
  route?: ComputingRoute
  paused: boolean
  go: (p: Part) => void
}
export type Sheet = Source & {
  p: Book
  target: string
  show: (step: Step, target?: string) => void
  edit: (e: BuildEdit) => void
}

export function Next({
  children,
  click,
  disabled = false,
}: {
  children: ReactNode
  click: () => void
  disabled?: boolean
}) {
  return (
    <button className="btn primary" onClick={click} disabled={disabled}>
      {children}
      <ArrowRight size={16} />
    </button>
  )
}

export function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="cs-more build-more">
      <summary>
        {title}
        <ChevronDown size={16} />
      </summary>
      {children}
    </details>
  )
}

export function Remove({
  title,
  description,
  perform,
  word = "删除",
  label = word,
  icon = false,
}: {
  title: string
  description: string
  perform: () => void
  word?: string
  label?: string
  icon?: boolean
}) {
  // A confirmation must still refer to the version that opened it.
  const { shelf } = usePortal()
  const [pending, approve] = useState<typeof shelf>()
  const ask = pending === shelf
  const set = (value: boolean) => approve(value ? shelf : undefined)
  return (
    <>
      <button className="text-link erase" aria-label={label} onClick={() => set(true)}>
        <Trash2 size={16} />
        {!icon && word}
      </button>
      {ask && (
        <Dialog title={title} styleName="search-panel confirm-panel" onClose={() => set(false)}>
          <p>{description}</p>
          <div className="actions">
            <button className="btn secondary" onClick={() => set(false)}>
              取消
            </button>
            <button
              className="btn danger"
              onClick={() => {
                set(false)
                perform()
              }}
            >
              确认{word}
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
export function focusBuild(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id)
    if (!el) return
    el.focus({ preventScroll: true })
    el.scrollIntoView({
      block: id === "build-observation" ? "start" : "center",
      behavior: "instant",
    })
  })
}

export function Batches({
  names,
  value,
  choose,
}: {
  names: { batch: number; note: string }[]
  value: number
  choose: (n: number) => void
}) {
  if (names.length < 2) return null
  return (
    <div role="group" aria-label="切换批次" className="build-choices">
      {names.map(({ batch, note }) => (
        <button
          key={batch}
          className="btn secondary"
          aria-pressed={value === batch}
          onClick={() => choose(batch)}
        >
          <span>第 {batch} 批</span>
          <span>{note}</span>
        </button>
      ))}
    </div>
  )
}
