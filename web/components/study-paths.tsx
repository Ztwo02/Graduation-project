"use client"
import { assistance } from "@/lib/shelf"

import { useRef } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight, ArrowUp, Check, Link2 } from "lucide-react"
import { levels, pathHref, period, price, resourceLabels, type Direction } from "@/lib/model"
import { studyDraft, formFields } from "@/lib/shelf"
import { CompareButton, DeskLink, External } from "./common"
import { ExportButton } from "./export"
import { usePortal } from "./portal"

const difference = formFields.find((field) => field.key === "difference")!
const sampleSteps = ["准备", "操作", "记录"]

function PersonalIdea({ item }: { item: Direction }) {
  const { shelf, storage, change } = usePortal()
  const saved = shelf.drafts[item.id]
  const initial = saved ?? studyDraft(item, assistance(shelf, item.id))
  return (
    <div className="personal-idea">
      <div className="idea-label">
        <label htmlFor="my-change">我想怎么改</label>
        <span aria-hidden="true">
          {initial.difference.length} / {difference.limit}
        </span>
      </div>
      <textarea
        id="my-change"
        rows={difference.rows}
        maxLength={difference.limit}
        aria-describedby="idea-hint"
        placeholder={difference.placeholder}
        disabled={storage === "reading"}
        value={initial.difference}
        onChange={(e) =>
          change({
            type: "draft",
            field: "difference",
            id: item.id,
            value: { ...initial, difference: e.target.value },
          })
        }
      />
      <p id="idea-hint">
        {storage === "temporary"
          ? "仅当前页面保留。"
          : storage === "session"
            ? "仅在这个标签页内暂存。"
            : storage === "reading"
              ? "正在读取本机草稿…"
              : "输入后自动存入本机这条方向的讨论单。"}
        {saved && "已保留你在工作台的其他修改。"}
      </p>
      <div className="actions">
        <CompareButton item={item} />
        <DeskLink item={item} />
      </div>
      {shelf.compared.length > 0 && (
        <Link className="text-link bench-link" href="/desk?tab=compare">
          前往工作台对比 {shelf.compared.length} 个方向 <ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}

function PathNotes({ item: d, returnToMenu }: { item: Direction; returnToMenu?: () => void }) {
  const { catalog, say } = usePortal()
  const route = d.route
  const links = d.workIds.map((id) => catalog.works.find((w) => w.id === id)!)
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(pathHref(d), window.location.origin).href)
      say("已复制方向链接，不含个人草稿")
    } catch {
      window.history.replaceState(null, "", pathHref(d))
      say("无法访问剪贴板，请复制地址栏中的方向链接")
    }
  }

  const materials = d.resources.map((r) => resourceLabels[r])
  return (
    <div className="study-notes" id="study-notes" data-direction={d.id}>
      <h3>{d.question}</h3>
      {route && <p className="study-pivot">{route.pivot}</p>}
      <dl className="read-list">
        <div>
          <dt>最小范围</dt>
          <dd>{d.scope}</dd>
        </div>
        <div>
          <dt>交付成果</dt>
          <dd>{d.deliverable}</dd>
        </div>
        <div>
          <dt>技能与资源</dt>
          <dd>{[...d.skills, ...materials, d.teamSize + " 人起"].join(" · ")}</dd>
        </div>
      </dl>
      <div className="study-entry-links">
        {d.studio && (
          <Link href={"/desk?tab=plan&direction=" + d.id} className="btn primary customize-link">
            改成我的选题
            <ArrowRight size={17} />
          </Link>
        )}
        {links[0]?.field === "software" && (
          <Link className="btn secondary customize-link" href={"/desk?tab=cs&direction=" + d.id}>
            设计技术方案
            <ArrowRight size={17} />
          </Link>
        )}
      </div>
      <section className="first-try" aria-label="第一周小样">
        <h4>第一周怎么做</h4>
        <p>{d.firstWeek}</p>
        {route && (
          <>
            <ol>
              {route.sample.map((step, i) => (
                <li key={sampleSteps[i]}>
                  <strong>{sampleSteps[i]}</strong>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="sample-note">小样由编辑拟定，仅供练习。请用自己的材料验证并记录结果。</p>
            {links[0].guide && <ExportButton practice={d} />}
          </>
        )}
      </section>
      <h4>怎么判断做得好不好</h4>
      <dl className="read-list">
        {[
          ["验证方法", d.method],
          ["判断依据", d.measure],
          ["主要风险", d.risk],
          ["做不完时", d.fallback],
          ["时间充裕时", d.extension],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div>
          <dt>参考作品</dt>
          <dd className="reference-links">
            {links.map((w) => (
              <External key={w.id} href={w.url}>
                {w.title}
              </External>
            ))}
          </dd>
        </div>
      </dl>
      <div className="bring-to-desk">
        <h4>和导师讨论</h4>
        {route && <p>{route.mentor}</p>}
        <PersonalIdea item={d} />
        <div className="path-tools">
          <button type="button" className="text-link copy-path" onClick={copyLink}>
            <Link2 size={17} />
            复制方向链接
          </button>
          {returnToMenu && (
            <button type="button" className="text-link" onClick={returnToMenu}>
              回到方向选择 <ArrowUp size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function StudyPaths({ choices }: { choices: Direction[] }) {
  const section = useRef<HTMLElement>(null)
  const params = useSearchParams()
  const requested = params.get("direction")
  const picked = choices.find((d) => d.id === requested)
  const current = picked ?? choices[0]
  const choose = (d: Direction) => {
    if (d === picked) return
    window.history.replaceState(null, "", pathHref(d))
    // When using the sticky menu far down the page, show the new question.
    const target = section.current
    if (target && target.getBoundingClientRect().top < 0) target.scrollIntoView()
  }
  function returnToMenu() {
    const target = section.current
    target
      ?.querySelector<HTMLButtonElement>('.path-choices button[aria-pressed="true"]')
      ?.focus({ preventScroll: true })
    target?.scrollIntoView()
  }
  return (
    <section ref={section} className="study-paths" id="direction" aria-labelledby="paths-title">
      <div className="path-menu">
        <h2 id="paths-title">从这件作品出发</h2>
        <p>
          {choices.length > 1
            ? "选一个感兴趣的方向，看看第一周怎么做。"
            : "先看看这个方向的第一周任务。"}
        </p>
        {requested && !picked && (
          <p className="missing-path" role="status">
            链接中的方向不可用，已显示这件作品的可用建议。
          </p>
        )}
        <div className="path-choices" role="group" aria-label="选题方向">
          {choices.map((d) => {
            const active = current.id === d.id
            return (
              <button
                type="button"
                key={d.id}
                aria-pressed={active}
                aria-controls="study-notes"
                onClick={() => choose(d)}
              >
                <span className="pick-mark" aria-hidden="true">
                  {active && <Check size={16} strokeWidth={3} />}
                </span>
                <strong>{d.title}</strong>
                {d.route && <span>{d.route.fit}</span>}
                <small>{[levels[d.level], period(d), price(d)].join(" · ")}</small>
              </button>
            )
          })}
        </div>
        <p className="path-caveat">
          选题由编辑另拟。周期与费用按最小范围估算，请结合学院要求确认。
        </p>
        <a className="text-link" href="#source">
          查看原作档案
        </a>
      </div>
      <span className="sr-only" role="status">
        当前方向为{current.title}。{current.question}
      </span>
      <PathNotes
        key={current.id}
        item={current}
        returnToMenu={choices.length > 1 ? returnToMenu : undefined}
      />
    </section>
  )
}
