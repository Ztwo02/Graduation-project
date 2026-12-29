import { useState } from "react"
import { ArrowRight, ArrowUp, ArrowDown, Plus, Pencil } from "lucide-react"
import { activeBook, newJob, type Job, type Unit } from "@/lib/build-book"
import { batchList, batchStatus, callLabel, currentRun, testsFor } from "@/lib/build-checks"
import { Field } from "./cs-fields"
import { Batches, Next, Remove, focusBuild, type Sheet } from "./build-shared"

function Task({ sheet, unit, t, i }: { sheet: Sheet; unit: Unit; t: Job; i: number }) {
  const { b, p, edit, show, target } = sheet
  const [writing, set] = useState(
    !t.action.trim() || !t.proof.trim() || (target === t.id && !t.done),
  )
  const id = "job-" + t.id
  const [feature, jobId] = [unit.feature, t.id]
  const failure = t.repair ? p.runs.find((r) => r.id === t.repair) : undefined
  const test =
    failure && b.cases.find((c) => c.feature === unit.feature && c.id === failure.test.id)
  const retry = test && currentRun(p, unit, test)?.id === failure?.id
  const patch = (patch: Partial<Pick<Job, "action" | "proof" | "done">>) =>
    edit({ kind: "job", feature, id: jobId, patch })
  const label = (t.repair ? "返工" : "任务") + " " + (i + 1)
  const missing = !t.action.trim() || !t.proof.trim()
  function move(down: boolean) {
    edit({ kind: "moveJob", id: jobId, feature, down })
    focusBuild(id)
  }
  return (
    <div role="group" aria-label={label} className="build-job" key={t.id} id={id} tabIndex={-1}>
      <div className="build-line">
        <label className="cs-tick">
          <input
            type="checkbox"
            checked={t.done}
            aria-label={"完成" + label}
            disabled={!t.done && (p.ready !== 2 || missing)}
            onChange={(e) => {
              patch({ done: e.target.checked })
              set(false)
            }}
          />
          {label} · {t.done ? "已完成" : missing ? "待补内容" : "待做"}
        </label>
        <button className="text-link" onClick={() => set(!writing)} aria-expanded={writing}>
          {!writing && <Pencil size={14} />}
          {writing ? "收起编辑" : "编辑任务"}
        </button>
      </div>
      {failure && (
        <p className="build-quote">
          未通过的输入 · {failure.test.input}
          <br />
          预期 · {failure.test.expected}
          <br />
          实际 · {failure.actual}
        </p>
      )}
      {writing ? (
        <div className="build-edit">
          {t.done && (
            <p className="cs-hint">修改已完成任务会重新打开这项任务，相关功能需要复测。</p>
          )}
          <Field
            label={t.repair ? "返工改法" : "开发操作"}
            value={t.action}
            set={(action) => patch({ action })}
            hint={
              t.repair
                ? "写下准备修改哪条规则，如何避免同样的错误"
                : "在哪个模块，用哪一组数据，完成哪个动作？"
            }
          />
          <Field
            label="交付材料"
            value={t.proof}
            set={(proof) => patch({ proof })}
            hint="别人拿到什么文件或演示，能看出这项任务完成了？"
          />
          <div className="build-line">
            <div className="cs-actions">
              <button className="text-link" disabled={!i} onClick={() => move(false)}>
                <ArrowUp size={16} />
                上移
              </button>
              <button
                className="text-link"
                disabled={i === unit.tasks.length - 1}
                onClick={() => move(true)}
              >
                <ArrowDown size={16} />
                下移
              </button>
            </div>
            <Remove
              title={"删除" + label + "？"}
              word="删除任务"
              description={
                "任务与交付要求会移除，实测记录会保留。" +
                (t.done ? "相关功能需重新测试。" : "无法撤销。")
              }
              perform={() => {
                edit({ kind: "removeJob", feature, id: jobId })
                focusBuild("add-" + feature)
              }}
            />
          </div>
        </div>
      ) : (
        <>
          <p>{t.action || "待填写操作"}</p>
          <p className="cs-hint">交付 · {t.proof || "待填写材料"}</p>
        </>
      )}
      {missing && <p className="cs-hint">补全操作和交付材料才能勾选完成。</p>}
      {test && (
        <button className="line-link" onClick={() => show("tests", test.id)}>
          {retry && t.done ? "复测这条用例" : "查看对应验收"}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  )
}

export function Development(sheet: Sheet) {
  const { p, b, edit, show, go, target } = sheet
  const { units, endpoints } = activeBook(b, p)
  const modules = units.filter(
    (u, i) => units.findIndex((item) => item.module.trim() === u.module.trim()) === i,
  )
  const groups = batchList(b, p)
  const choices = Array.from(new Set([...modules.map((_, i) => i + 1), ...groups])).sort(
    (a, b) => a - b,
  )
  const [selected, choose] = useState(
    () =>
      units.find((u) => u.tasks.some((t) => t.id === target))?.batch ??
      (target.startsWith("batch-")
        ? Number(target.slice(6))
        : units.find((u) => u.tasks.some((t) => !t.done))?.batch),
  )
  const batch = selected && groups.includes(selected) ? selected : groups[0]
  const state = batchStatus(b, p, batch)
  const names = groups.map((n) => {
    const jobs = batchStatus(b, p, n).tasks
    return { batch: n, note: jobs.filter((t) => t.done).length + " / " + jobs.length + " 项完成" }
  })
  return (
    <section aria-label="分批开发">
      <div className="build-line">
        <h4 id="build-work-heading" tabIndex={-1}>
          安排 {modules.length} 个模块
        </h4>
        <button className="text-link" onClick={() => go("week")}>
          对照首周任务
          <ArrowRight size={15} />
        </button>
      </div>
      <p className="cs-sub">
        先做其他模块要用的部分。需要一起演示的模块选同一批。同名模块一起移动，首周进度另记。
      </p>
      <div className="build-schedule">
        {modules.map((u) => (
          <label key={u.feature} className="cs-field">
            <span>
              {u.module || "模块待填写"}
              <small>
                {units
                  .filter((v) => v.module.trim() === u.module.trim())
                  .map((v) => v.name || "未命名功能")
                  .join("、")}
              </small>
            </span>
            <select
              aria-label={(u.module || "模块") + "的批次"}
              value={u.batch}
              onChange={(e) => {
                const batch = Number(e.target.value)
                edit({ kind: "batch", feature: u.feature, batch })
                choose(batch)
              }}
            >
              {choices.map((n) => (
                <option value={n} key={n}>
                  第 {n} 批
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {p.ready < 2 && (
        <div className="cs-notice">
          可以先拆任务。勾选完成前需核对全案设计。
          <button className="text-link" onClick={() => show(p.ready ? "calls" : "tables")}>
            {p.ready ? "去核对接口" : "去核对表结构"}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
      <Batches names={names} value={batch} choose={choose} />
      <div className="build-line">
        <h4>第 {batch} 批 · 开发任务</h4>
        <span className="tip">完成后手动勾选</span>
      </div>
      {state.units.map((u) => (
        <section
          key={u.feature}
          aria-label={(u.name || "未命名功能") + "的任务"}
          className="build-unit"
        >
          <div className="build-source">
            <strong>
              {u.module || "模块待填写"} · {u.name || "功能待填写"}
            </strong>
            <span>{testsFor(b, u).length} 条用例</span>
            <p>
              调用 ·{" "}
              {endpoints
                .filter((a) => a.feature === u.feature)
                .map(callLabel)
                .join("、")}
            </p>
          </div>
          {u.tasks.map((t, i) => (
            <Task key={t.id} sheet={sheet} unit={u} t={t} i={i} />
          ))}
          {!u.tasks.some((t) => !t.repair) && (
            <p className="cs-hint">请拆出至少一项能单独运行的开发操作。</p>
          )}
          <button
            className="text-link"
            id={"add-" + u.feature}
            onClick={() => {
              const value = newJob()
              edit({ kind: "addJob", feature: u.feature, value })
              focusBuild("job-" + value.id)
            }}
          >
            <Plus size={16} />
            添加开发任务
          </button>
        </section>
      ))}
      <div className="build-next">
        <button className="line-link" onClick={() => show("calls")}>
          返回接口设计
        </button>
        <Next click={() => show("tests", "batch-" + batch)}>查看本批验收</Next>
      </div>
    </section>
  )
}
