import { accessNames, caseKinds, priorities, trackNames, type Blueprint } from "./blueprint"
import type { ReviewTarget } from "./design-changes"
import type { AssessmentTurn } from "./design-contract"

export const reviewChapters = {
  idea: "题目与技术",
  scope: "功能与模块",
  data: "数据与接口",
  cases: "测试用例",
  week: "首周任务",
} as const
export type ReviewChapter = keyof typeof reviewChapters
export type Excerpt = { part: ReviewChapter; label: string; value: string; target?: ReviewTarget }
const labels = {
  title: "暂定题目",
  audience: "使用对象与场景",
  goal: "核心问题",
  difference: "我的改法",
  stack: "技术栈",
  reason: "取舍理由",
  contract: "调用约定",
  failure: "异常处理",
}

// This list doubles as the preview and the field-to-row binding. Never
// serialize an Excerpt or a Blueprint: the wire format is a plain label/value map.
export function excerpts(b: Blueprint): Excerpt[] {
  const rows: Excerpt[] = []
  function overview(part: ReviewChapter, fields: (keyof typeof labels)[]) {
    for (const field of fields)
      rows.push({
        part,
        label: labels[field],
        value: b.overview[field],
        target: { group: "overview", field },
      })
  }
  overview("idea", ["title", "audience", "goal", "difference"])
  rows.push({ part: "idea", label: "技术方向", value: trackNames[b.track] })
  overview("idea", ["stack", "reason"])
  const names = new Map(b.features.map((f, i) => [f.id, "功能" + (i + 1)]))
  b.features.forEach((f) => {
    const base = { part: "scope" as const }
    const label = names.get(f.id) + "·"
    const field = (suffix: string, key: "name" | "module" | "logic" | "deferral") =>
      rows.push({
        ...base,
        label: label + suffix,
        value: f[key],
        target: { group: "features", id: f.id, field: key },
      })
    field("名称", "name")
    rows.push({ ...base, label: label + "范围", value: priorities[f.priority] })
    field("负责模块", "module")
    if (f.priority === "first") field("处理规则", "logic")
    else field("暂缓理由", "deferral")
  })
  b.entities.forEach((e, i) => {
    const label = "数据" + (i + 1) + "·"
    for (const [field, suffix] of [
      ["name", "名称"],
      ["fields", "字段与单位"],
      ["constraint", "约束与关系"],
    ] as const)
      rows.push({
        part: "data",
        label: label + suffix,
        value: e[field],
        target: { group: "entities", id: e.id, field },
      })
    const uses = b.access
      .filter((a) => a.entity === e.id)
      .map((a) => names.get(a.feature) + accessNames[a.mode])
    rows.push({ part: "data", label: label + "读写关系", value: uses.join("、") })
  })
  overview("data", ["contract", "failure"])
  b.cases.forEach((c, i) => {
    const label = "用例" + (i + 1) + "·"
    rows.push({ part: "cases", label: label + "关联功能", value: names.get(c.feature) ?? "未关联" })
    rows.push({ part: "cases", label: label + "类型", value: caseKinds[c.kind] })
    for (const [field, suffix] of [
      ["input", "输入与前置条件"],
      ["expected", "预期结果"],
    ] as const)
      rows.push({
        part: "cases",
        label: label + suffix,
        value: c[field],
        target: { group: "cases", id: c.id, feature: c.feature, kind: c.kind, field },
      })
  })
  b.week.forEach((t, i) => {
    if (t.done) return
    for (const [field, suffix] of [
      ["action", "具体操作"],
      ["proof", "交付材料"],
    ] as const)
      rows.push({
        part: "week",
        label: "任务" + (i + 1) + "·" + suffix,
        value: t[field],
        target: { group: "week", id: t.id, field },
      })
  })
  return rows
}
export function selectTurn(
  rows: Excerpt[],
  selected: ReadonlySet<string>,
  focus: AssessmentTurn["focus"],
): AssessmentTurn {
  return {
    focus,
    fields: Object.fromEntries(
      rows.filter((r) => selected.has(r.label)).map((r) => [r.label, r.value]),
    ),
  }
}
