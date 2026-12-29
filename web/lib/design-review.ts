import {
  type Blueprint,
  type TestExample,
  type WeekTask,
  accessNames,
  caseKinds,
  priorities,
  trackNames,
} from "./blueprint"
import { referenceFor, type ComputingRoute } from "./computing"
import { attribution, sourceLabels } from "./model"
import { serviceNames, type Service } from "./services"
import { guidance } from "./technical-guidance"

export const parts = {
  idea: "题目与技术",
  scope: "功能与模块",
  data: "数据与接口",
  cases: "测试用例",
  week: "首周任务",
  review: "方案评审",
  build: "实施指导",
  preview: "预览与导出",
} as const
export type Part = keyof typeof parts
type Section = Exclude<Part, "preview" | "review" | "build">
const filled = (...values: string[]) => values.every((s) => s.trim().length > 0)
export function completeCase(t: TestExample) {
  return !!t.feature && filled(t.input, t.expected)
}
export function firstFeatures(b: Blueprint) {
  return b.features.filter((f) => f.priority === "first")
}
function linkedData(b: Blueprint, feature: string) {
  return b.entities.flatMap((e) => {
    const mode = b.access.find((a) => a.feature === feature && a.entity === e.id)?.mode
    return mode ? [{ name: e.name.trim(), mode }] : []
  })
}
export function dataUses(b: Blueprint, feature: string) {
  return linkedData(b, feature)
    .map(({ mode, name }) => accessNames[mode] + (name || "未命名数据"))
    .join("、")
}
export function activeCases(b: Blueprint) {
  const ids = new Set(firstFeatures(b).map((f) => f.id))
  return b.cases.filter((c) => ids.has(c.feature))
}
export function inspectDesign(b: Blueprint) {
  const f = b.overview
  const issues: { part: Section; message: string }[] = []
  const add = (part: Section, message: string) => issues.push({ part, message })
  if (!filled(f.title, f.audience, f.goal)) add("idea", "写出题目、使用对象和要解决的一个问题。")
  if (!filled(f.difference)) add("idea", "写清自己要改变的一点，以及怎样看出差异。")
  if (!filled(f.stack, f.reason)) add("idea", "选一套能用的工具，说明它适合这次验证的原因。")
  const core = firstFeatures(b)
  if (!core.length) add("scope", "先选一项首版功能，留下一条可演示的路径。")
  if (core.length > 3) add("scope", "首版超过三项。先考虑删去哪一项仍能演示核心问题。")
  if (core.some((r) => !filled(r.name, r.module, r.logic)))
    add("scope", "把每项首版功能交给具体模块，写清它的处理规则。")
  if (
    new Set(core.map((r) => r.name.trim()).filter(Boolean)).size <
    core.filter((r) => r.name.trim()).length
  )
    add("scope", "区分同名的首版功能，方便看清各自的测试。")
  if (!b.features.some((t) => t.priority !== "first" && t.name.trim()))
    add("scope", "写下一项打算暂缓或舍弃的功能，给首版划定边界。")
  if (b.features.some((t) => t.priority !== "first" && !filled(t.name, t.deferral)))
    add("scope", "给暂缓或舍弃的功能写明理由，保留原处理规则以便以后重启。")
  if (!b.entities.length || b.entities.some((e) => !filled(e.name, e.fields, e.constraint)))
    add("data", "为数据写出名称、字段和至少一条约束。")
  const unused = core.find((f) => !b.access.some((a) => a.feature === f.id))
  if (unused) add("data", "注明「" + (unused.name.trim() || "未命名功能") + "」要读写哪项数据。")
  if (!filled(f.contract, f.failure)) add("data", "写出接口或函数的输入、输出，以及错误时的处理。")
  const active = activeCases(b)
  const complete = active.filter(completeCase)
  const missing = core.filter((t) => !complete.some((c) => c.feature === t.id))
  if (missing.length)
    add("cases", "给「" + (missing[0].name.trim() || "未命名功能") + "」补一组输入和预期结果。")
  if (b.cases.some((c) => !c.feature)) add("cases", "还有用例未关联功能，请指定它要检验的操作。")
  if (complete.length < active.length && !missing.length)
    add("cases", "把首版用例中空着的输入和预期结果补全。")
  if (core.length && !complete.some((t) => t.kind === "normal"))
    add("cases", "先写一次正常操作和应该看到的结果。")
  if (core.length && !complete.some((t) => t.kind !== "normal"))
    add("cases", "补一组边界或异常用例。试试刚好达标的值，先写预期。")
  const seen = new Map<string, string>()
  for (const c of complete) {
    const key = c.feature + "|" + c.input.trim()
    if (seen.has(key)) {
      add(
        "cases",
        seen.get(key) === c.expected.trim()
          ? "同一功能有重复的用例，试着只改一个条件。"
          : "同样的输入有不同预期，补充初始状态或核对判断规则。",
      )
      break
    }
    seen.set(key, c.expected.trim())
  }
  if (!b.week.length || b.week.some((t) => !filled(t.action, t.proof)))
    add("week", "为首周每个任务写清操作和要留下的材料。")
  return { issues, core, covered: core.length - missing.length, missing, active, complete }
}
export function proposedWeek(b: Blueprint, focus?: string): Pick<WeekTask, "action" | "proof">[] {
  const core = firstFeatures(b)
  const f = core.find((t) => t.id === focus) ?? core[0]
  const name = f?.name.trim() || "一项核心功能"
  const test = b.cases.find((c) => c.feature === f?.id && c.kind === "normal" && completeCase(c))
  const boundary = b.cases.find(
    (c) => c.feature === f?.id && c.kind !== "normal" && completeCase(c),
  )
  const first = f && linkedData(b, f.id).find((t) => t.name)?.name
  const material = first ? "先为「" + short(first) + "」准备三条虚构记录。" : "列出要用的虚构记录。"
  const start = guidance[b.track].first
  return [
    { action: start + material, proof: "一份注明来源、输入和预期的样例表。" },
    {
      action:
        "只做「" +
        short(name) +
        "」。" +
        (f?.module.trim() ? "用「" + short(f.module.trim()) + "」处理。" : "") +
        (test
          ? "先试「" + short(test.input) + "」。"
          : "从一组正常输入开始，跑通从输入到输出的最短路径。"),
      proof: test
        ? "记录真实输出，再与「" + short(test.expected) + "」比较。"
        : "保留一组输入、预期和实际输出。",
    },
    {
      action: boundary
        ? "检验「" +
          short(name) +
          "」的" +
          caseKinds[boundary.kind] +
          "情况。输入「" +
          short(boundary.input) +
          "」。"
        : "保留前一组的其他条件，再改变一个边界值。核对两次输出。",
      proof: boundary
        ? "记录实际表现，对照预期「" + short(boundary.expected) + "」，写下还缺哪条证据。"
        : "对照表、一个还不能证明的结论和一个准备问导师的问题。",
    },
  ]
}
function short(s: string) {
  return s.length <= 72 ? s : s.slice(0, 71).replace(/[\uD800-\uDBFF]$/, "") + "…"
}

export type DesignSection = { heading: string; lines: [string, string][] }
const blank = "待补充"
const value = (s: string) => s.trim() || blank
const joined = (...values: string[]) => values.map(value).join(" · ")
export function designCredit(b: Blueprint, route?: ComputingRoute) {
  const ref = b.origin ?? b.reading
  if (ref) {
    if (
      !route ||
      Object.entries(referenceFor(route)).some(([k, v]) => v !== ref[k as keyof typeof ref])
    )
      throw new Error("参考作品需要重新核对")
  }
  const credit: DesignSection = {
    heading: "参考与说明",
    lines: [
      [
        "起点",
        b.origin
          ? "参考编辑示例起草，可由学生修改。技术与测试方案不代表原作实现。"
          : b.reading
            ? "自拟题目。原作仅供阅读，方案内容由本人核对。"
            : "自拟题目。方案内容由本人核对。",
      ],
    ],
  }
  if (ref && route) {
    credit.lines.push(
      ["参考作品", route.work.original],
      ["出处", joined(attribution(route.work), sourceLabels[route.work.source])],
      ["公开来源", route.work.url],
      ["编辑方向", route.item.title],
    )
  }
  return credit
}
export function designReport(
  b: Blueprint,
  route?: ComputingRoute,
  reviewed: readonly Service[] = [],
): DesignSection[] {
  const credit = designCredit(b, route)
  const o = b.overview
  const { issues, core, covered } = inspectDesign(b)
  const report: DesignSection[] = [
    {
      heading: "要解决的问题",
      lines: [
        ["暂定题目", value(o.title)],
        ["技术方向", trackNames[b.track]],
        ["使用对象", value(o.audience)],
        ["核心问题", value(o.goal)],
        ["我的改法", value(o.difference)],
        ["技术选择", value(o.stack)],
        ["取舍理由", value(o.reason)],
      ],
    },
    {
      heading: "功能与模块",
      lines: b.features.map((f) => [
        priorities[f.priority],
        f.priority === "first"
          ? joined(f.name, f.module, dataUses(b, f.id) || "读写关系待补充", f.logic)
          : [value(f.name), f.module.trim(), f.deferral.trim()].filter(Boolean).join(" · "),
      ]),
    },
    {
      heading: "数据与接口",
      lines: [
        ...b.entities.map(
          (e) => [value(e.name), joined(e.fields, e.constraint)] as [string, string],
        ),
        ["调用约定", value(o.contract)],
        ["异常处理", value(o.failure)],
      ],
    },
    {
      heading: "测试设计",
      lines: [
        [
          "首版覆盖",
          covered +
            " / " +
            core.length +
            " 项功能写有输入和预期。以下均为计划，实际结果需另行记录。",
        ],
        ...b.cases.map((c) => {
          const f = b.features.find((f) => f.id === c.feature)
          return [
            [
              f && f.priority !== "first" ? priorities[f.priority] : "",
              f ? value(f.name) : "未关联",
              caseKinds[c.kind],
            ]
              .filter(Boolean)
              .join(" · "),
            value(c.input) + " → " + value(c.expected),
          ] as [string, string]
        }),
      ],
    },
    {
      heading: "首周任务",
      lines: b.week.map((t, i) => [
        i + 1 + " · " + (t.done ? "已完成" : "待做"),
        value(t.action) + "　交付材料 · " + value(t.proof),
      ]),
    },
    {
      heading: "带给导师的问题",
      lines: [
        ["我想确认", value(o.ask)],
        ["AI 使用说明", o.aiUse.trim() || "待本人核对"],
      ],
    },
  ]
  if (reviewed.length) {
    report[report.length - 1].lines.push([
      "技术评审记录",
      "曾收到" +
        reviewed.map((s) => serviceNames[s]).join("、") +
        "的方案评审回复。具体采纳情况由本人说明，未据此判定程序正确。",
    ])
  }
  if (issues.length)
    report.push({ heading: "还需核对", lines: issues.map((i) => [parts[i.part], i.message]) })
  report.push(credit)
  return report
}

// Student text is never interpreted as Markdown syntax, links or raw HTML.
// Keep line breaks in a paragraph without permitting a second heading.
function escapeNote(s: string) {
  return s
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .replace(/([\\`*_[\]()!#|~])/g, "\\$1")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}
export function designMarkdown(sections: DesignSection[], mode: "design" | "build" = "design") {
  return (
    (mode === "design" ? "# 计算机毕设技术方案 · 讨论稿\n\n" : "# 计算机毕设实施单\n\n") +
    sections
      .map(
        ({ heading, lines }) =>
          "## " +
          heading +
          "\n\n" +
          lines
            .map(
              ([label, body]) =>
                "- **" +
                escapeNote(label) +
                "**　" +
                (heading === "参考与说明" && label === "公开来源"
                  ? "<" + new URL(body).href + ">"
                  : escapeNote(body)),
            )
            .join("\n"),
      )
      .join("\n\n") +
    "\n"
  )
}
