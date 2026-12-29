import { accessNames, caseKinds, type Blueprint } from "./blueprint"
import { activeBook, buildBasis, keyNames, type Book, type Run } from "./build-book"
import { batchList, batchStatus, currentRun, findColumn, callLabel } from "./build-checks"
import type { ComputingRoute } from "./computing"
import { designCredit, type DesignSection } from "./design-review"
import { serviceNames, type Service } from "./services"

export type Selection = {
  tables: string[]
  endpoints: string[]
  batches: number[]
  runs: string[]
  evidence: string[]
}
export function nothingSelected(): Selection {
  return { tables: [], endpoints: [], batches: [], runs: [], evidence: [] }
}
export function localDate(ms: number) {
  const d = new Date(ms),
    pad = (n: number) => String(n).padStart(2, "0")
  return (
    d.getFullYear() +
    "-" +
    pad(d.getMonth() + 1) +
    "-" +
    pad(d.getDate()) +
    " " +
    pad(d.getHours()) +
    ":" +
    pad(d.getMinutes())
  )
}
export function runLabel(r: Run) {
  return (r.previous ? "复测" : "初测") + " · " + (r.outcome === "pass" ? "通过" : "未通过")
}
export function isLatest(b: Blueprint, p: Book, r: Run) {
  const u = p.units.find((u) => u.feature === r.test.feature)
  const t = b.cases.find((t) => t.id === r.test.id && t.feature === u?.feature)
  return !!(
    t &&
    u &&
    b.features.some((f) => f.id === u.feature && f.priority === "first") &&
    buildBasis(b) === p.basis &&
    currentRun(p, u, t)?.id === r.id
  )
}
const value = (s: string) => s.trim() || "待补充"
const label = (key: string, content: string): [string, string] => [key, content]

// Build the preview, printout and download from one allowlist. Never spread
// whole designs, pending notes, repair evidence or unchecked observations.
export function buildReport(
  b: Blueprint,
  p: Book,
  pick: Selection,
  route?: ComputingRoute,
  services: readonly Service[] = [],
): DesignSection[] {
  if (buildBasis(b) !== p.basis) throw Error("请先核对方案变动")
  const credit = designCredit(b, route)
  const { tables, endpoints, units } = activeBook(b, p)
  const chosen = tables.filter((t) => pick.tables.includes(t.entity))
  const report: DesignSection[] = []
  for (const [i, t] of chosen.entries()) {
    report.push({
      heading: "数据表 " + (i + 1),
      lines: [
        ["表名", value(t.name)],
        ...t.columns.map((c) => {
          const target = findColumn(chosen, c.target)
          const link = !c.target
            ? ""
            : target
              ? " · 关联 " + value(target.table.name) + "." + value(target.column.name)
              : " · 关联字段未列出"
          return label(value(c.name), c.type + " · " + keyNames[c.role] + link)
        }),
        ["约束与关系", value(t.rule)],
      ],
    })
  }
  for (const [i, a] of endpoints.filter((a) => pick.endpoints.includes(a.id)).entries()) {
    const u = units.find((u) => u.feature === a.feature)!
    const uses = chosen.flatMap((t) => {
      const x = b.access.find((x) => x.feature === u.feature && x.entity === t.entity)
      return x ? [accessNames[x.mode] + " " + value(t.name)] : []
    })
    report.push({
      heading: "接口 " + (i + 1),
      lines: [
        ["所属功能", value(u.module) + " · " + value(u.name)],
        ["调用", callLabel(a)],
        ["输入", value(a.request)],
        ["正常返回", value(a.response)],
        ["异常处理", value(a.error)],
        ...(uses.length ? [label("所选表中的读写", uses.join("、"))] : []),
      ],
    })
  }
  for (const batch of batchList(b, p).filter((n) => pick.batches.includes(n))) {
    const s = batchStatus(b, p, batch)
    report.push({
      heading: "第 " + batch + " 批开发",
      lines: [
        ["学生自验", s.signed ? "本人已确认 · " + localDate(s.signed.at) : "尚未确认"],
        [
          "当前进度",
          s.tasks.filter((j) => j.done).length +
            " / " +
            s.tasks.length +
            " 项任务完成，" +
            s.runs.length +
            " / " +
            s.tests.length +
            " 条用例最近一次记录为通过。",
        ],
        ...s.units.flatMap((u) => [
          label("模块", value(u.module) + " · " + value(u.name)),
          ...u.tasks.map((t, i) =>
            label(
              (t.repair ? "返工" : "任务") + " " + (i + 1) + (t.done ? " · 已完成" : " · 待做"),
              value(t.action) + "　交付材料 · " + value(t.proof),
            ),
          ),
        ]),
      ],
    })
  }
  const selected = p.runs.filter((r) => pick.runs.includes(r.id)).reverse()
  for (const [i, r] of selected.entries()) {
    const prev = selected.findIndex((s) => s.id === r.previous)
    report.push({
      heading: "实测记录 " + (i + 1),
      lines: [
        ["运行时的模块", value(r.module) + " · " + value(r.name)],
        ["记录时间", localDate(r.at) + " · 第 " + r.edition + " 版 · 第 " + r.batch + " 批"],
        [
          "本人判断",
          runLabel(r) +
            " · " +
            (isLatest(b, p, r) ? "当前用例最近记录" : "历史记录，不计入当前验收"),
        ],
        ...(prev < 0 ? [] : [label("上一次", "实测记录 " + (prev + 1))]),
        ["输入 · " + caseKinds[r.test.kind], r.test.input],
        ["预期", r.test.expected],
        ["实际", r.actual],
        ...(pick.evidence.includes(r.id) ? [label("证据位置", r.evidence)] : []),
      ],
    })
  }
  if (!report.length) return []
  if (services.length)
    credit.lines.push([
      "技术评审",
      "曾收到" +
        services.map((s) => serviceNames[s]).join("、") +
        "的方案评审回复，具体用途由本人说明。",
    ])
  return [
    {
      heading: "本次选送",
      lines: [
        ["题目", value(b.overview.title)],
        [
          "实施设计",
          "第 " + p.edition + " 版 · " + ["表结构待核对", "接口待核对", "表与接口已核对"][p.ready],
        ],
        [
          "记录范围",
          "仅列本人选中的材料。" +
            (selected.length
              ? "实际结果与判断由学生填写，证据位置不含附件。"
              : "本次未附实测原文。") +
            "网站不运行学生代码。",
        ],
      ],
    },
    ...report,
    credit,
  ]
}
