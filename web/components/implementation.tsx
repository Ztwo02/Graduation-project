"use client"
import { useSyncExternalStore, useState, useEffect } from "react"
import { ArrowLeft, ArrowRight, Check, FileDown } from "lucide-react"
import { accessNames } from "@/lib/blueprint"
import { activeBook, matchesBuild, type Book, type BuildEdit } from "@/lib/build-book"
import { batchList, batchStatus } from "@/lib/build-checks"
import { canStart, proposeBuild } from "@/lib/build-start"
import { firstFeatures, dataUses, activeCases } from "@/lib/design-review"
import { locationPart, openView, watch } from "./cs-navigation"
import { usePortal } from "./portal"
import { Next, More, Remove, stages, type Sheet, type Step, type Source } from "./build-shared"
import { Tables, Endpoints } from "./build-design"
import { Development } from "./build-tasks"
import { Acceptance } from "./build-acceptance"
import { Sharing } from "./build-sharing"
import BuildMap from "./build-map"

function Overview({
  b,
  p,
  go,
  begin,
}: {
  b: Source["b"]
  p?: Book
  go: Source["go"]
  begin: () => void
}) {
  const core = firstFeatures(b)
  const active = activeCases(b)
  const other = b.features.length - core.length
  return (
    <div className="build-start">
      {p && (
        <p className="cs-error" role="status">
          技术方案有变动。下方是当前范围。更新后保留以前的表、接口和任务，新增项会单独起草。请对照新规则调整原有文字，再核对、复测。旧结果保留为历史。
        </p>
      )}
      <p className="cs-sub">
        先核对全部数据表和接口，再按模块分批开发。每批都用自己的程序运行，记录结果。
      </p>
      <div className="build-line">
        <h4>全案数据 · {b.entities.length} 项</h4>
        <button className="line-link" onClick={() => go("data")}>
          调整数据与接口
          <ArrowRight size={14} />
        </button>
      </div>
      {!b.entities.length ? (
        <p className="cs-notice">先添加一种要保存或读取的记录。文件中的一行也可以。</p>
      ) : (
        <dl className="build-map">
          {b.entities.map((e, i) => {
            const uses = core.flatMap((f) => {
              const mode = b.access.find((a) => a.feature === f.id && a.entity === e.id)?.mode
              return mode ? [{ f, mode }] : []
            })
            return (
              <div key={e.id}>
                <dt>
                  {e.name.trim() || "数据 " + (i + 1)}
                  <p>{e.fields || "字段待填写"}</p>
                </dt>
                <dd>
                  {uses.length
                    ? uses.map(({ f, mode }) => (
                        <div key={f.id}>
                          <span>{accessNames[mode]}</span>
                          {f.module.trim() || f.name || "未命名模块"}
                        </div>
                      ))
                    : "暂未指定读写模块"}
                </dd>
              </div>
            )
          })}
        </dl>
      )}
      <div className="build-line">
        <h4>首版功能 · {core.length} 项</h4>
        <button className="line-link" onClick={() => go("scope")}>
          调整功能与模块
          <ArrowRight size={14} />
        </button>
      </div>
      {!core.length ? (
        <p className="cs-notice">先把至少一项功能设为首版，注明由哪个模块完成。</p>
      ) : (
        <ul className="build-scope">
          {core.map((f, i) => {
            const cases = active.filter((t) => t.feature === f.id)
            return (
              <li key={f.id}>
                <strong>{f.name.trim() || "功能 " + (i + 1)}</strong>
                <span>{f.module || "模块待填写"}</span>
                <span>{!dataUses(b, f.id) ? "待关联数据" : cases.length + " 条用例"}</span>
              </li>
            )
          })}
        </ul>
      )}
      <p className="cs-sub">
        {other ? other + " 项非首版功能暂不排期。" : ""}
        用方案原文和示例在本机起草，不改原方案，不代填实测。
      </p>
      <div className="cs-actions build-begin">
        {canStart(b) ? (
          <Next click={begin}>{p ? "更新实施范围" : "起草全案表与接口"}</Next>
        ) : (
          <Next click={() => go(!core.length ? "scope" : "data")}>
            {!core.length ? "先选首版功能" : "先添加数据"}
          </Next>
        )}
        <button className="text-link" onClick={() => go("review")}>
          回到方案评审
        </button>
      </div>
      {p && (
        <More title="查看更新前的设计与记录">
          <Archive b={b} p={p} all />
        </More>
      )}
    </div>
  )
}

function Archive({ b, p, all = false }: { b: Source["b"]; p: Book; all?: boolean }) {
  const live = activeBook(b, p)
  const tables = p.tables.filter((t) => all || !live.tables.includes(t))
  const calls = p.endpoints.filter((a) => all || !live.endpoints.includes(a))
  const units = p.units.filter((u) => all || !live.units.includes(u))
  const content = (
    <div className="build-archive">
      {tables.map((t) => (
        <p key={t.entity}>
          <strong>{t.name || "未命名表"}</strong> ·{" "}
          {t.columns.map((c) => c.name + " " + c.type).join("、")}。{t.rule}
        </p>
      ))}
      {calls.map((a) => (
        <p key={a.id}>
          <strong>
            {a.method} {a.path}
          </strong>{" "}
          · {a.request} → {a.response}。{a.error}
        </p>
      ))}
      {units.map((u) => (
        <div key={u.feature}>
          <strong>
            {u.module} · {u.name}
          </strong>
          {u.tasks.map((t) => (
            <p key={t.id}>
              {t.action} · {t.proof}
            </p>
          ))}
        </div>
      ))}
      {all &&
        p.runs.map((r) => (
          <p key={r.id}>
            {r.name} · {r.test.input} · 实际 {r.actual} · {r.evidence}
          </p>
        ))}
    </div>
  )
  if (all) return content
  if (!tables.length && !calls.length && !units.length) return null
  return <More title="不在当前范围的旧稿">{content}</More>
}
function resume({ b }: Source, p: Book): Step {
  if (p.ready < 2) return p.ready === 0 ? "tables" : "calls"
  return batchList(b, p).some((n) => batchStatus(b, p, n).tasks.some((t) => !t.done))
    ? "work"
    : "tests"
}
const stepHeadings: Record<Step, string> = {
  tables: "build-table-heading",
  calls: "build-call-heading",
  work: "build-work-heading",
  tests: "build-tests-heading",
  map: "build-map-heading",
  share: "build-share-heading",
}
export default function Implementation(props: Source) {
  const { b, route, paused } = props
  const { change, shelf, say } = usePortal()
  const p = shelf.builds[b.key]
  const fragment = useSyncExternalStore(watch, locationPart, () => "")
  const [, , , requested, target = ""] = fragment.split("/")
  // Entering from My designs resumes at the next open step. A normal edit
  // must not switch chapters under the user's cursor.
  const [initial] = useState<Step>(() => (p ? resume(props, p) : "tables"))
  const step =
    Object.hasOwn(stages, requested) || requested === "share" || requested === "map"
      ? (requested as Step)
      : initial
  const inScope = !!p && matchesBuild(b, p)
  useEffect(() => {
    // A repair and its retest take priority over the normal step heading.
    // A keystroke or evidence save never moves focus back to the heading.
    const direct = /^[0-9a-f-]{36}$/.test(target)
    const id =
      direct && step === "tests"
        ? "build-observation"
        : direct && step === "work"
          ? "job-" + target
          : ""
    const frame = requestAnimationFrame(() => {
      const destination = id && document.getElementById(id)
      const title = document.querySelector<HTMLElement>(".cs-edit-body > h3")
      const heading = destination || document.getElementById(stepHeadings[step]) || title
      if (!heading) return
      heading.focus({ preventScroll: true })
      const entry =
        destination ||
        (matchMedia("(max-width:840px)").matches ? title : heading.closest(".cs-workspace"))
      ;(entry ?? heading).scrollIntoView({ block: "start", behavior: "instant" })
      if (!destination) heading.scrollIntoView({ block: "nearest", behavior: "instant" })
    })
    return () => cancelAnimationFrame(frame)
  }, [inScope, step, target, b.key])
  function show(step: Step, target = "") {
    openView("edit/" + b.key + "/build/" + step + (target ? "/" + target : ""))
  }
  function edit(edit: BuildEdit) {
    change({
      type: "implement",
      key: b.key,
      before: p?.revision ?? null,
      revision: crypto.randomUUID(),
      edit,
    })
  }
  const clear = p && (
    <div className="build-end">
      <span className="tip">实施资料只保存在本机，不随 AI 评审发送。</span>
      <Remove
        title="清除这份方案的实施资料？"
        word="清除实施资料"
        description="本方案的表结构、接口、开发任务、实测草稿和全部验收记录将一并清除，无法恢复。技术方案与评审记录会保留。"
        perform={() => {
          edit({ kind: "clear" })
          say("已清除实施资料，技术方案已保留")
          props.go("build")
        }}
      />
    </div>
  )
  if (!p || !inScope)
    return (
      <section className="build" aria-label="实施范围">
        <Overview
          b={b}
          p={p}
          go={props.go}
          begin={() => {
            edit(proposeBuild(b, route))
            show("tables")
          }}
        />
        {clear}
      </section>
    )
  const sheet: Sheet = { ...props, p, target, edit, show }
  const batches = batchList(b, p)
  const { tasks, signed } = batches.reduce(
    (v, n) => {
      const s = batchStatus(b, p, n)
      return {
        tasks: v.tasks + s.tasks.filter((t) => !t.done).length,
        signed: v.signed + Number(!!s.signed),
      }
    },
    { tasks: 0, signed: 0 },
  )
  const done = {
    tables: p.ready > 0,
    calls: p.ready === 2,
    work:
      p.ready === 2 &&
      !tasks &&
      activeBook(b, p).units.every((u) => u.tasks.some((t) => !t.repair)),
    tests: batches.length > 0 && signed === batches.length,
  }
  return (
    <>
      <section className="build" aria-label="实施进度">
        <div className="build-steps" role="group" aria-label="实施步骤">
          {Object.entries(stages).map(([key, label], i) => {
            const k = key as keyof typeof stages
            return (
              <button
                key={k}
                aria-current={step === k ? "step" : undefined}
                onClick={() => show(k)}
              >
                <span aria-hidden="true">{done[k] ? <Check size={16} /> : i + 1}</span>
                {label}
                {done[k] && (
                  <span className="sr-only">
                    {i < 2 ? "已核对" : i === 2 ? "已完成" : "已自验"}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <div className="build-tools">
          <span>
            第 {p.edition} 版 · 已自验 {signed} / {batches.length} 批
          </span>
          <div className="cs-actions">
            {step === "map" ? (
              <button
                className="line-link"
                onClick={() => show(Object.hasOwn(stages, target) ? (target as Step) : "tables")}
              >
                <ArrowLeft size={15} />
                返回当前步骤
              </button>
            ) : (
              step !== "share" && (
                <button className="line-link" onClick={() => show("map", step)}>
                  全案对照
                </button>
              )
            )}
            {step === "share" ? (
              <button className="line-link" onClick={() => show("tests")}>
                <ArrowLeft size={15} />
                回到验收
              </button>
            ) : (
              <button className="line-link" disabled={paused} onClick={() => show("share")}>
                <FileDown size={16} />
                导出实施单
              </button>
            )}
          </div>
        </div>
        {step === "map" && <BuildMap {...sheet} />}
        {step === "tables" && <Tables key={target} {...sheet} />}
        {step === "calls" && <Endpoints key={target} {...sheet} />}
        {step === "work" && <Development key={target} {...sheet} />}
        {step === "tests" && <Acceptance key={target} {...sheet} />}
        {step !== "share" && (
          <>
            <Archive b={b} p={p} />
            {clear}
          </>
        )}
      </section>
      {step === "share" && !paused && <Sharing {...sheet} />}
    </>
  )
}
