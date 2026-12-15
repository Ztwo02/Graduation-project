import {
  type Catalog,
  type Direction,
  type Constraints,
  type Field,
  primary,
  published,
  period,
  price,
  levels,
  resourceLabels,
  constraintsSchema,
} from "./model"
import type { Assistance } from "./services"
import { conflicts } from "./match"
import { draftFor, type Draft } from "./shelf"

// This is the complete cross-page payload. In particular, never pass the
// student's interest text, transcript, model response or consent to the desk.
export interface BriefPlan {
  id: string
  weeks: number
  limits: string
  schedule: string
  ask: string
}

const prompts: Record<Field, string> = {
  design: "需要再做实物打样或请人测试吗？",
  software: "还需要补哪些边界测试或部署验证？",
  research: "现有材料能支持多大范围的结论？",
}

export function planFor(catalog: Catalog, item: Direction, constraints: Constraints): BriefPlan {
  const active = published(catalog)
  const d = active.directions.find((d) => d.id === item.id)
  const c = constraintsSchema.parse(constraints)
  if (!d || conflicts(active, d, c).length) throw Error("请重新确认选题条件与来源。")
  const group = primary(active, d).field
  const weeks = Math.min(c.weeks ?? d.weeks[1], d.weeks[1])
  const budget =
    c.budget === undefined ? price(d) : c.budget === 0 ? "零预算" : "预算上限 " + c.budget + " 元"
  const excluded = Array.from(new Set(c.excluded))
  const resources =
    (d.resources.length ? "需" + d.resources.map((r) => resourceLabels[r]).join("、") + "。" : "") +
    (excluded.length ? "无需" + excluded.map((r) => resourceLabels[r]).join("、") + "。" : "")
  const summary = [
    c.weeks ? "可用 " + c.weeks + " 周" : period(d),
    c.teamSize === 1 ? "单人" : c.teamSize ? c.teamSize + " 人" : d.teamSize + " 人起",
    budget,
    c.level && levels[c.level] + "以内",
  ]
    .filter(Boolean)
    .join(" · ")
  const limits = summary + "。" + resources
  return {
    id: d.id,
    weeks,
    limits,
    schedule: limits + "首周" + d.firstWeek,
    ask: weeks + " 周内完成" + d.deliverable + "。" + (d.route?.mentor ?? prompts[group]),
  }
}

export function draftWithPlan(item: Direction, plan: BriefPlan, assisted: Assistance): Draft {
  if (item.id !== plan.id) throw Error("选题方向与计划不一致")
  return { ...draftFor(item, assisted), schedule: plan.schedule, ask: plan.ask }
}

export function milestones(d: Direction, weeks: number) {
  const end = Math.min(d.weeks[1], weeks)
  if (end < d.weeks[0] || end < 3) return []
  return [
    { when: "第 1 周", task: d.firstWeek },
    { when: end === 3 ? "第 2 周" : "第 2–" + (end - 1) + " 周", task: d.method },
    { when: "第 " + end + " 周", task: d.measure },
  ]
}
