"use client"
import { usePortal } from "./portal"
import { serviceNames } from "@/lib/services"
import { useState } from "react"
import { ArrowRight } from "lucide-react"
import {
  fields,
  sectors,
  resourceLabels,
  levels,
  constraintsSchema,
  type Constraints,
  type Resource,
} from "@/lib/model"
import { sensitive, refusal, concerns } from "@/lib/coach"
const numbers = [
  ["weeks", "可用周数", 1, 104],
  ["budget", "预算上限（元）", 0, 1000000],
  ["teamSize", "团队人数", 1, 50],
] as const
export function CoachForm({
  value: c,
  onChange: set,
  manual,
  onConfirm,
  back,
  cloud,
  busy,
}: {
  value: Constraints
  onChange: (value: Constraints) => void
  manual: boolean
  onConfirm: (values: Constraints) => void
  back: () => void
  cloud: boolean
  busy: boolean
}) {
  const { onlineModel } = usePortal()
  const [invalid, error] = useState("")
  function toggle(key: Resource, active: boolean) {
    const resources = new Set(c.excluded)
    if (active) resources.add(key)
    else resources.delete(key)
    set({ ...c, excluded: [...resources] })
  }
  return (
    <form
      className="coach-fields"
      onSubmit={(event) => {
        event.preventDefault()
        const parsed = constraintsSchema.safeParse(c)
        if (!parsed.success) {
          error("请检查可用周数、预算和人数，并填写整数。")
          return
        }
        if (sensitive(c.interest ?? "")) {
          error(concerns.sensitive)
          return
        }
        if (refusal(c.interest ?? "")) {
          error(concerns.refusal)
          return
        }
        onConfirm(parsed.data)
      }}
    >
      <h3 tabIndex={-1}>{manual ? "手动选条件" : "这些条件对吗？"}</h3>
      <p className="tip">
        {manual ? "这次只在本机筛选。" : "请核对剩余周数和预算，日期不会自动换算成周数。"}
        留空代表不限，预算填 0 表示不另花钱。
      </p>
      <div className="condition-selects">
        {(
          [
            ["field", "专业方向", fields],
            ["industry", "所在行业", sectors],
            ["level", "最高难度", Object.fromEntries(levels.slice(1).map((k, i) => [i + 1, k]))],
          ] as const
        ).map(([key, label, dict]) => (
          <label key={key}>
            {label}
            <select
              value={c[key] ?? ""}
              onChange={(e) =>
                set({
                  ...c,
                  [key]: e.target.value
                    ? key === "level"
                      ? Number(e.target.value)
                      : e.target.value
                    : undefined,
                })
              }
            >
              <option value="">不限</option>
              {Object.entries(dict).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="condition-numbers">
        {numbers.map(([key, label, min, max]) => (
          <label key={key}>
            {label}
            <input
              aria-label={label}
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              step={1}
              value={c[key] ?? ""}
              placeholder="不限"
              onChange={(e) =>
                set({ ...c, [key]: e.target.value === "" ? undefined : Number(e.target.value) })
              }
            />
          </label>
        ))}
      </div>
      <fieldset className="exclude">
        <legend>无法获得的资源</legend>
        <div>
          {(Object.keys(resourceLabels) as Resource[]).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={!!c.excluded?.includes(key)}
                onChange={(e) => toggle(key, e.target.checked)}
              />
              {resourceLabels[key]}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        技能、兴趣或想做的成果
        <textarea
          rows={2}
          maxLength={180}
          placeholder="如熟悉前端，对地图和检索感兴趣"
          value={c.interest ?? ""}
          onChange={(e) => set({ ...c, interest: e.target.value })}
        />
      </label>
      {cloud && !manual && (
        <p className="tip">
          确认后会将上述条件与候选方向发送给{onlineModel ? serviceNames[onlineModel] : "模型"}排序。
        </p>
      )}
      {invalid && (
        <p className="form-error" role="alert">
          {invalid}
        </p>
      )}
      <div className="actions">
        <button type="button" disabled={busy} onClick={back} className="btn secondary">
          返回
        </button>
        <button type="submit" disabled={busy} className="btn primary">
          {busy ? "正在核对来源…" : "确认条件，查看方向"}
          <ArrowRight size={17} />
        </button>
      </div>
    </form>
  )
}
