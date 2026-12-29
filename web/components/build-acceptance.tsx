import { useState } from "react"
import { ArrowRight, Check, RotateCcw, Wrench } from "lucide-react"
import { caseKinds, type TestExample } from "@/lib/blueprint"
import { activeBook, newJob, type Observation, type Unit, type Run } from "@/lib/build-book"
import {
  batchList,
  batchStatus,
  currentRun,
  recordBlock,
  sameTest,
  testRuns,
} from "@/lib/build-checks"
import { localDate, runLabel } from "@/lib/build-report"
import { Batches, Next, More, Remove, focusBuild, type Sheet } from "./build-shared"
import { Field } from "./cs-fields"

function Result({ run: r, full = false }: { run: Run; full?: boolean }) {
  return (
    <div className="build-result" role={full ? undefined : "status"}>
      <div className="build-line">
        <strong className={r.outcome === "fail" ? "build-failed" : ""}>
          {runLabel(r)}
          {!full && " · 已记录"}
        </strong>
        <span>
          {localDate(r.at)} · 第 {r.edition} 版
        </span>
      </div>
      {full && (
        <p>
          {r.module} · {r.name} · 当时第 {r.batch} 批
        </p>
      )}
      {full && (
        <p>
          输入 · {r.test.input}
          <br />
          预期 · {r.test.expected}
        </p>
      )}
      {r.change && <p>返工 · {r.change}</p>}
      <p>实际 · {r.actual}</p>
      <p>证据 · {r.evidence}</p>
    </div>
  )
}
function Inputs({ note }: { note: Observation }) {
  return (
    <p>
      当时的输入 · {note.test.input}
      <br />
      原预期 · {note.test.expected}
      <br />
      实际 · {note.actual || "未填写"}
      <br />
      证据 · {note.evidence || "未填写"}
    </p>
  )
}
function DraftRemoval({ id, sheet }: { id: string; sheet: Sheet }) {
  return (
    <Remove
      word="放弃草稿"
      title="放弃这次实测草稿？"
      description="未提交的实际结果和证据位置会被删除，已记录的实测不受影响。"
      perform={() => {
        sheet.edit({ kind: "discard", id })
        focusBuild("build-observation")
      }}
    />
  )
}

function ObservationForm({ t, u, sheet }: { t: TestExample; u: Unit; sheet: Sheet }) {
  const { b, p, edit, show, go } = sheet
  const [again, ask] = useState(false)
  const last = currentRun(p, u, t)
  const previous = testRuns(p, t)
  const repair = last?.outcome === "fail" ? u.tasks.find((j) => j.repair === last.id) : undefined
  const needFix = last?.outcome === "fail" && !repair?.done
  const block = recordBlock(b, p, u, t)
  const draft = p.drafts[t.id]
  const note: Observation = draft ?? {
    test: t,
    actual: "",
    evidence: "",
    outcome: "",
    edition: p.edition,
    epoch: u.epoch,
  }
  function patch(change: Partial<Observation>) {
    edit({ kind: "observe", value: { ...note, ...change } })
  }
  const stale =
    draft && (!sameTest(t, note.test) || note.edition !== p.edition || note.epoch !== u.epoch)
  const history = previous.filter((r) => r !== last)
  const ready = note.actual.trim() && note.evidence.trim() && note.outcome
  const repeat = previous.length > 0
  const work = () => show("work", "batch-" + u.batch)
  return (
    <section aria-label="实测对照" className="build-observe" id="build-observation" tabIndex={-1}>
      <div className="build-source">
        <strong>
          {u.module} · {u.name}
        </strong>
        <span>{caseKinds[t.kind]}用例</span>
        <dl>
          <div>
            <dt>输入</dt>
            <dd>{t.input || "待填写"}</dd>
          </div>
          <div>
            <dt>预期</dt>
            <dd>{t.expected || "待填写"}</dd>
          </div>
        </dl>
      </div>
      {last && <Result run={last} />}
      {repair?.done && (
        <p className="build-quote">
          已完成返工 · {repair.action}。请用上面的输入重新运行，记录新结果。
        </p>
      )}
      {stale ? (
        <div className="cs-error">
          方案、任务或用例已变动。旧草稿仅供核对，请保留需要的文字后放弃草稿，再重新实测。
          <Inputs note={draft} />
          <DraftRemoval id={t.id} sheet={sheet} />
        </div>
      ) : needFix ? (
        <div className="build-repair">
          <p>对照预期和实际，找出第一个不一致的地方。先改一项，再用同一输入复测。</p>
          <button
            className="btn primary"
            onClick={() => {
              const value =
                repair ?? newJob("", "改动前后的差异和相同输入下的两次运行记录。", last.id)
              if (!repair) edit({ kind: "addJob", feature: u.feature, value })
              show("work", value.id)
            }}
          >
            <Wrench size={16} />
            {repair ? "继续返工" : "安排返工"}
          </button>
        </div>
      ) : block ? (
        <div className="cs-notice">
          <p>{block}，再记录实测。</p>
          <button
            className="text-link"
            onClick={() => {
              if (p.ready < 2) show(p.ready ? "calls" : "tables")
              else if (!t.input.trim() || !t.expected.trim()) go("cases")
              else work()
            }}
          >
            {p.ready < 2
              ? "去核对设计"
              : !t.input.trim() || !t.expected.trim()
                ? "补充测试用例"
                : "去完成本批任务"}
            <ArrowRight size={15} />
          </button>
        </div>
      ) : last?.outcome === "pass" && !again && !draft ? (
        <button
          className="line-link"
          onClick={() => {
            ask(true)
            focusBuild("build-observation")
          }}
        >
          <RotateCcw size={15} />
          再测一次
        </button>
      ) : (
        <div className="build-entry">
          <p className="cs-sub">
            {!last && repeat ? "此前的记录已过期，请重新运行。" : ""}
            在自己的程序中准备前置条件，运行一次。只记观察到的内容，证据用脱敏文件名或日志编号。
          </p>
          <Field
            label="实际结果"
            value={note.actual}
            set={(actual) => patch({ actual })}
            hint="程序实际返回了什么？哪些记录发生了变化？"
          />
          <Field
            label="证据位置"
            value={note.evidence}
            set={(evidence) => patch({ evidence })}
            rows={1}
            hint="例如 本机日志第 12 行或截图编号，不上传文件"
          />
          <fieldset>
            <legend>我的判断</legend>
            <div className="cs-actions">
              {(["pass", "fail"] as const).map((v) => (
                <label className="cs-tick" key={v}>
                  <input
                    type="radio"
                    checked={note.outcome === v}
                    name="build-outcome"
                    onChange={() => patch({ outcome: v })}
                  />
                  {v === "pass" ? "通过" : "未通过"}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="cs-actions">
            <button
              className="btn primary"
              disabled={!ready}
              onClick={() => {
                edit({ kind: "record", id: t.id, at: Date.now() })
                ask(false)
                focusBuild("build-observation")
              }}
            >
              {repeat ? "保存复测结果" : "保存实测记录"}
            </button>
            {draft && <DraftRemoval id={t.id} sheet={sheet} />}
            {again && !draft && (
              <button className="line-link" onClick={() => ask(false)}>
                取消复测
              </button>
            )}
          </div>
          <p className="cs-hint">{draft ? "草稿已暂存。" : ""}实际结果、证据和判断都要由你填写。</p>
        </div>
      )}
      {history.length > 0 && (
        <More title={"对照以前的 " + history.length + " 次记录"}>
          {history.map((r) => (
            <Result run={r} full key={r.id} />
          ))}
        </More>
      )}
    </section>
  )
}

function Retired({ sheet }: { sheet: Sheet }) {
  const { b, p } = sheet
  const active = activeBook(b, p).units
  const outside = (id: string) =>
    !b.cases.some((c) => c.id === id && active.some((u) => u.feature === c.feature))
  const runs = p.runs.filter((r) => outside(r.test.id))
  const drafts = Object.values(p.drafts).filter((n) => outside(n.test.id))
  if (!runs.length && !drafts.length) return null
  return (
    <More title="已移出范围的实测和草稿">
      {drafts.map((d) => (
        <div key={d.test.id}>
          <Inputs note={d} />
          <DraftRemoval sheet={sheet} id={d.test.id} />
        </div>
      ))}
      {runs.map((r) => (
        <Result run={r} full key={r.id} />
      ))}
    </More>
  )
}

export function Acceptance(sheet: Sheet) {
  const { b, p, edit, show, target, go, paused } = sheet
  const statuses = batchList(b, p).map((n) => ({ batch: n, ...batchStatus(b, p, n) }))
  const hasDraft = (s: (typeof statuses)[number]) => s.tests.some(({ t }) => p.drafts[t.id])
  const [chosen, choose] = useState(
    () =>
      statuses.find((s) => s.tests.some((x) => x.t.id === target) || target === "batch-" + s.batch)
        ?.batch ??
      statuses.find(hasDraft)?.batch ??
      statuses.find((s) => !s.signed)?.batch,
  )
  const s = statuses.find((x) => x.batch === chosen) ?? statuses[0]
  const { batch, tests, reason, signed } = s
  // Resume unfinished work on entry. Keep the new result on screen after
  // recording it, including the link back to a failed test's repair.
  const resume = (n: number, preferred = "") => {
    const items = statuses.find((x) => x.batch === n)?.tests ?? []
    return (
      (
        items.find((x) => x.t.id === preferred) ??
        items.find((x) => p.drafts[x.t.id]) ??
        items.find((x) => x.run?.outcome === "fail") ??
        items.find((x) => !x.run) ??
        items[0]
      )?.t.id ?? ""
    )
  }
  const [key, pick] = useState(() => resume(batch, target))
  const item = tests.find((x) => x.t.id === key) ?? tests[0]
  const next = tests.find(
    (x) => x.t !== item?.t && (!x.run || x.run.outcome === "fail" || p.drafts[x.t.id]),
  )
  const names = statuses.map((x) => ({
    batch: x.batch,
    note: x.signed ? "已自验" : x.runs.length + " / " + x.tests.length + " 条通过",
  }))
  const remaining = statuses.find((x) => x.batch !== batch && !x.signed)
  const missing = s.units.filter((u) => !tests.some((x) => x.u.feature === u.feature))
  const select = (id: string) => {
    pick(id)
    focusBuild("build-observation")
  }
  return (
    <section aria-label="阶段验收">
      <Batches
        value={batch}
        names={names}
        choose={(n) => {
          choose(n)
          pick(resume(n))
        }}
      />
      <div className="build-line">
        <h4 id="build-tests-heading" tabIndex={-1}>
          第 {batch} 批 · {s.runs.length} / {tests.length} 条通过
        </h4>
        <button className="text-link" onClick={() => go("cases")}>
          调整测试用例
          <ArrowRight size={15} />
        </button>
      </div>
      <p className="cs-sub">
        逐条对照程序输出。下面的预期来自技术方案，网站不运行代码，也不会替你判定通过。
      </p>
      {missing.length > 0 && (
        <p className="cs-error">
          请为「{missing.map((u) => u.name || "未命名功能").join("、")}」补充测试用例，再验收本批。
        </p>
      )}
      <div className="build-cases" role="group" aria-label="选择验收用例">
        {tests.map(({ u, t, run }, i) => {
          const stale = !run && p.runs.some((r) => r.test.id === t.id)
          const label = p.drafts[t.id]
            ? "有草稿"
            : !run
              ? stale
                ? "需复测"
                : "待实测"
              : run.outcome === "pass"
                ? "通过"
                : u.tasks.some((task) => task.repair === run.id && task.done)
                  ? "待复测"
                  : "需返工"
          return (
            <button key={t.id} aria-pressed={item.t.id === t.id} onClick={() => select(t.id)}>
              <span>
                {i + 1} · {caseKinds[t.kind]}
              </span>
              <span>{t.input || "未填写输入"}</span>
              <strong className={run?.outcome === "fail" ? "build-failed" : ""}>{label}</strong>
            </button>
          )
        })}
      </div>
      {item && <ObservationForm key={item.t.id} u={item.u} t={item.t} sheet={sheet} />}
      {next && (
        <button className="text-link build-another" onClick={() => select(next.t.id)}>
          查看另一条待验用例
          <ArrowRight size={15} />
        </button>
      )}
      <div className="build-sign" id="build-sign" tabIndex={-1}>
        {signed ? (
          <>
            <p role="status">
              <Check size={18} />第 {batch} 批已由本人确认 · {localDate(signed.at)}
            </p>
            <button className="line-link" onClick={() => edit({ kind: "reopen", batch })}>
              撤回本批确认
            </button>
          </>
        ) : (
          <>
            <p>{reason || "已完成本批任务，每条用例都有通过记录。请核对材料后确认。"}</p>
            <button
              className="btn primary"
              disabled={!!reason}
              onClick={() => {
                edit({ kind: "sign", batch, at: Date.now(), runs: s.runs })
                focusBuild("build-sign")
              }}
            >
              确认本批验收
            </button>
          </>
        )}
      </div>
      <Retired sheet={sheet} />
      <div className="build-next">
        <button className="line-link" onClick={() => show("work", "batch-" + batch)}>
          查看本批任务
        </button>
        {signed && remaining ? (
          <Next click={() => show("work", "batch-" + remaining.batch)}>
            继续第 {remaining.batch} 批
          </Next>
        ) : (
          <button className="line-link" disabled={paused} onClick={() => show("share")}>
            选择导出内容
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </section>
  )
}
