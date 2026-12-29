import { type Blueprint } from "./blueprint"
import { fieldValue, sameField, type ReviewPatch, type ReviewTarget } from "./design-changes"
import type { Opinion } from "./design-contract"
import { excerpts, type Excerpt, type ReviewChapter } from "./design-excerpts"
import type { Service } from "./services"
import type { ComputingRoute } from "./computing"
import { inspectDesign, proposedWeek } from "./design-review"
import { probeFor } from "./design-probes"
import { guidance } from "./technical-guidance"
import { comparisons } from "./comparison-hints"
import { reviewCases } from "./test-feedback"

export interface Finding {
  id: string
  part: ReviewChapter
  label: string
  priority: "先改" | "再完善"
  problem: string
  why: string
  action: string
  check: string
  evidence?: string
  patch?: ReviewPatch
  row?: string
}
export type ModelFinding = Finding & { service: Service; opinion: Opinion }
export type WriteHint = (
  target: ReviewTarget,
  detail: Omit<Finding, "part" | "label" | "patch">,
  suggestion?: string,
) => void

export function modelFindings(
  notes: Opinion[],
  reviewed: Excerpt[],
  service: Service,
): ModelFinding[] {
  return notes.map((opinion, i) => {
    const { target: label, priority, problem, why, suggestion, check, evidence } = opinion
    const item = reviewed.find((r) => r.label === label)
    if (!item?.target) throw new SyntaxError()
    return {
      id: "ai-" + i,
      part: item.part,
      label,
      priority,
      problem,
      why,
      action: suggestion,
      check,
      evidence,
      service,
      opinion,
      patch: { kind: "text", target: item.target, before: item.value, after: suggestion },
    }
  })
}
export function clip(s: string, limit = 42) {
  return s.length <= limit ? s : s.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, "") + "…"
}
const tooBroad =
  /^(?:提升|提高|改善|增加|优化|完善)(?:系统|整体|使用|用户|查询)?(?:效果|体验|效率|性能|精度|准确率|功能|速度|稳定性)[。！!]?$/u
const tag = (id: string, name: string) => (name.trim() ? "「" + clip(name.trim(), 20) + "」" : id)

// Each item has one concrete next move. Missing authored information calls
// for student input, never an inferred result or a silent fill of the form.
export function reviewBlueprint(b: Blueprint, route?: ComputingRoute) {
  const rows = excerpts(b)
  const result: Finding[] = []
  const write: WriteHint = (target, detail, suggestion = "") => {
    const line = rows.find((x) => x.target && sameField(target, x.target))
    const before = fieldValue(b, target)
    if (!line || before === undefined) return
    result.push({
      ...detail,
      part: line.part,
      label: line.label,
      patch: { kind: "text", target, before, after: suggestion },
    })
  }
  const tips = guidance[b.track]
  const probe = probeFor(b, route)
  const { core } = inspectDesign(b)
  const o = b.overview
  const goal = tag("这个题目", o.title)
  const main = tag("首版功能", core[0]?.name ?? "")
  const initial = (["title", "audience", "goal"] as const).find((k) => !o[k].trim())
  if (initial)
    write(
      { group: "overview", field: initial },
      {
        id: "need-" + initial,
        priority: "先改",
        problem:
          initial === "title"
            ? "先给方案取一个工作题名"
            : initial === "audience"
              ? "还不知道谁会用它"
              : "还没有可以检验的问题",
        why:
          initial === "audience"
            ? goal + "缺少具体使用环节，功能很容易越加越多。"
            : "没有限定场景和要检验的行为，后面的模块与测试就没有共同目标。",
        action:
          initial === "title"
            ? "写出一个场景和一种能观察的变化。"
            : initial === "audience"
              ? "写下一类使用者、他们在什么场景做哪件事。只写角色，不填姓名。"
              : tips.question,
        check: "让同学读一遍，看能否说出谁在什么条件下想得到什么结果。",
      },
    )
  if (!initial && (!o.difference.trim() || tooBroad.test(o.difference.trim()))) {
    const choice = probe && o.goal === route?.item.question ? probe.entry : undefined
    write(
      { group: "overview", field: "difference" },
      {
        id: "difference",
        priority: "先改",
        problem: "还没说明准备用什么做对照",
        why:
          goal +
          "需要把自己的改动和原有方法区分开。没有固定输入和对照方法，就难以解释差异从哪里来。",
        action: choice ? "保留同一组输入，只改变一个条件。以下是一种可改写的做法。" : tips.question,
        check: choice?.compare ?? comparisons[b.track][1],
      },
      choice?.difference ?? comparisons[b.track][0],
    )
  }
  if (!o.stack.trim())
    write(
      { group: "overview", field: "stack" },
      {
        id: "stack",
        priority: "再完善",
        problem: "还没选能做出第一个样例的工具",
        why: "工具会决定第一周能否验证" + main + "，也会影响要准备的数据和设备。",
        action: "先选一套能在手边运行的工具，再根据实际环境替换。",
        check: tips.options[0][1],
      },
      tips.options[0][0],
    )
  else {
    const picked = tips.options.find(([s]) => s === o.stack)
    if (
      !o.reason.trim() ||
      /^(?:好用|熟悉|方便|热门|性能好|简单|主流|合适|容易)[。！!]?$/u.test(o.reason.trim())
    )
      write(
        { group: "overview", field: "reason" },
        {
          id: "reason",
          priority: "再完善",
          problem: "工具和验证目标还没连起来",
          why: "只列出「" + clip(o.stack) + "」无法解释它如何验证" + main + "，也看不出限制。",
          action: "指出哪一项工具处理哪一步，拿哪条输入验证，再说明不适合的场景。",
          check: "暂时拿掉一项工具。复查同一用例是否仍能验证，能删就说明它为什么可以暂缓。",
        },
        picked?.[1],
      )
    if (o.stack.split(/[+＋、，,／/]/u).filter((x) => x.trim()).length >= 5)
      write(
        { group: "overview", field: "stack" },
        {
          id: "many-tools",
          priority: "再完善",
          problem: "首版列出的工具较多",
          why: "搭环境、部署和排查连接可能挤占验证" + main + "的时间。工具多本身不代表选型错误。",
          action: "只写出跑第一条用例必需的语言、存储或测试工具。若都必需，在取舍理由逐项解释。",
          check: "用最小组合跑同一组样例，再列出不能删去的依赖和原因。",
        },
      )
  }
  if (!core.length)
    result.push({
      id: "no-feature",
      part: "scope",
      label: "首版范围",
      priority: "先改",
      problem: "首版还没有要实现的功能",
      why: "没有可以演示的操作，模块、数据和用例都找不到对应对象。",
      action: "新增一项功能或把一项已有功能设为首版。优先选择可以独立演示的输入和输出。",
      check: "只看这项功能，能否演示一次从输入到结果的调用？",
    })
  if (core.length > 3) {
    const candidate =
      [...core]
        .reverse()
        .find(
          (f) => !b.cases.some((c) => c.feature === f.id && c.input.trim() && c.expected.trim()),
        ) ?? core[core.length - 1]
    const label = "功能" + (b.features.indexOf(candidate) + 1)
    result.push({
      id: "scope-" + candidate.id,
      priority: "先改",
      part: "scope",
      label: label + "·范围",
      problem: "首版同时安排了 " + core.length + " 项功能",
      why: "如果同时展开，每个模块都要准备数据、异常和测试。先看少一项能否仍然回答核心问题。",
      action: "可先把" + tag(label, candidate.name) + "移到“以后再做”。它的处理规则和用例会保留。",
      check: "检查剩余模块是否还依赖该功能。若主流程断开，撤回并换另一项。",
      evidence: candidate.name + " · 首版",
      patch: {
        kind: "defer",
        id: candidate.id,
        name: candidate.name,
        before: candidate.deferral,
        after: candidate.deferral || "首周先跑通主要输入与输出，再安排这项功能的联调与测试。",
      },
    })
  }
  const seen = new Set<string>()
  for (const f of core) {
    const name = tag("这项功能", f.name)
    const field =
      !f.name.trim() || seen.has(f.name.trim())
        ? "name"
        : !f.module.trim()
          ? "module"
          : !f.logic.trim()
            ? "logic"
            : undefined
    if (field)
      write(
        { group: "features", id: f.id, field },
        {
          id: "module-" + f.id + "-" + field,
          priority: "先改",
          problem:
            field === "name"
              ? f.name.trim()
                ? "有两项同名功能"
                : "还没说明要做什么"
              : field === "module"
                ? "没有模块负责" + name
                : name + "缺少可判断的规则",
          why: "无法把一次调用分给明确的模块，也很难为它单独设计测试。",
          action:
            field === "name"
              ? "用一个动词和一个对象命名。参考写法为“" +
                tips.example[0] +
                "”，请按自己的对象填写。"
              : field === "module"
                ? "写一个只承担这一步的模块名，明确它接收谁的输入。"
                : "写出满足条件和不满足条件的两个分支。" + tips.question,
          check: "用一条虚构输入口述处理步骤，检查每一步能否指向一个模块和一个预期结果。",
        },
      )
    seen.add(f.name.trim())
    if (
      f.name.trim() &&
      b.entities.some((e) => e.name.trim()) &&
      !b.access.some((a) => a.feature === f.id)
    )
      result.push({
        id: "access-" + f.id,
        part: "data",
        label: "数据读写",
        row: b.entities.find((e) => e.name.trim())?.id,
        priority: "先改",
        problem: name + "没有标明数据从哪里来",
        why: "输入输出无法追溯到数据项，也看不出应不应该修改原记录。",
        action:
          "展开相应数据项，在" +
          name +
          "旁选择读取、写入或读写。若只处理内存参数，就为该输入建一条数据说明。",
        check: "从一条用例反查它用到的字段。只读模块不应改变原记录。",
      })
  }
  if (core.length && core.length === b.features.length && core.length <= 3)
    result.push({
      id: "boundary",
      part: "scope",
      label: "取舍",
      priority: "再完善",
      problem: "还没有给首版划定边界",
      why: "需求增加时，没有记录可以解释哪些功能超出此次验证范围。",
      action: "列出一项本轮不做的需求，写清需要哪些额外材料、设备或验证条件。",
      check: "这项需求拿掉后，核心问题和演示路径应仍然成立。",
    })
  for (const f of b.features.filter(
    (f) => f.priority !== "first" && (!f.deferral.trim() || !f.name.trim()),
  )) {
    write(
      { group: "features", id: f.id, field: f.name.trim() ? "deferral" : "name" },
      {
        id: "out-" + f.id,
        priority: "再完善",
        problem: "暂缓的内容或原因还不完整",
        why: "后面容易把暂缓功能又算回本周任务。",
        action: f.name.trim()
          ? "写清" + tag("这项功能", f.name) + "需要的前提和重启条件。"
          : "写下要暂缓的具体操作。",
        check: "读完后能否明确何时再做、暂缓会影响哪项测试？",
      },
    )
  }
  if (!b.entities.length)
    result.push({
      id: "no-data",
      part: "data",
      label: "数据项",
      priority: "先改",
      problem: "没有说明测试要用什么数据",
      why: "即使只有一个函数也需要能复现的输入。",
      action: "先新增一项数据，标出字段、单位、允许的值和使用它的模块。",
      check: tips.first,
    })
  for (const e of b.entities) {
    const field = !e.name.trim()
      ? "name"
      : !e.fields.trim()
        ? "fields"
        : !e.constraint.trim() || /^(非空|正常|合法|有效|无)$/.test(e.constraint.trim())
          ? "constraint"
          : undefined
    if (field)
      write(
        { group: "entities", id: e.id, field },
        {
          id: "data-" + e.id + "-" + field,
          priority: "先改",
          problem:
            field === "name"
              ? "数据项还没有名字"
              : field === "fields"
                ? tag("数据项", e.name) + "缺少字段说明"
                : "数据约束还不能区分有效值和例外",
          why: "样例记录的格式或取值范围不明确，别人很难用同一输入复现。",
          action:
            field === "name"
              ? "写出代表一条记录的对象，只用虚构数据。"
              : field === "fields"
                ? "列出能复现一次操作的最少字段。数值写清单位，注明怎样唯一定位。"
                : "为「" + clip(e.fields) + "」写明一条取值范围、唯一性或空值规则。",
          check: "准备一条刚好合规和一条只违反一个条件的记录，标出应当接受哪条。",
        },
      )
  }
  const source = b.entities.find((e) => e.fields.trim() && e.constraint.trim())
  if (
    source &&
    !b.origin &&
    ["ai", "search", "data"].includes(b.track) &&
    !/(?:授权|许可|来源|自拟|虚构|自编|公开|样例|合成|模拟|采样|脱敏)/.test(
      [o.reason, o.difference, ...b.entities.map((e) => e.constraint)].join(" "),
    )
  ) {
    write(
      { group: "entities", id: source.id, field: "constraint" },
      {
        id: "source-" + source.id,
        priority: "先改",
        problem: "还没找到数据来源和可用范围",
        why:
          "仅凭字段名无法确认「" +
          clip(source.name) +
          "」的材料能否取得，也无法说明哪些样例可以用于评测。",
        action: "如果尚未取得可用材料，先限定为自拟数据。已有授权时按实际情况改写来源和用途。",
        check: "选一条输入，核对来源、允许的使用方式，以及它是否也出现在答案或训练材料里。",
      },
      source.constraint.length < 244
        ? source.constraint +
            " 首轮仅用自拟样例演练，单独保留评测输入与预期，不据此推断真实场景效果。"
        : undefined,
    )
  }
  const contract = !o.contract.trim()
  if (contract || !o.failure.trim())
    write(
      { group: "overview", field: contract ? "contract" : "failure" },
      {
        id: contract ? "contract" : "failure",
        priority: "再完善",
        problem: contract ? "还没约定一次调用的输入和输出" : "异常发生时应该保留什么？",
        why: "调用方无法判断" + main + "什么时候算成功，也不知道失败后还能否重试。",
        action: contract
          ? "按自己的方案写出调用参数和返回值。可参考这种结构「" + tips.call + "」。"
          : "写清一组不合规输入、提示内容和必须保留的状态。",
        check: "把同一请求重放一遍。检查输出和状态能否由约定推断。",
      },
    )
  const cases = reviewCases(b, core, probe, write)
  const week = proposedWeek(b)
  if (!b.week.length)
    result.push({
      id: "no-week",
      part: "week",
      label: "首周任务",
      priority: "再完善",
      problem: "还没安排首周交付",
      why: "没有可以检查的材料就很难判断进度。",
      action: "在首周任务里选择一项首版功能，预览并采纳一条任务。",
      check: "第一周结束时能展示一张输入、预期和实际输出对照表。",
    })
  for (const [i, t] of b.week.entries()) {
    if (t.done) continue
    const key = !t.action.trim()
      ? "action"
      : !t.proof.trim() ||
          /^(完成|截图|报告|代码|文档|演示|测试|测试结果|材料)$/.test(t.proof.trim())
        ? "proof"
        : undefined
    if (key) {
      write(
        { group: "week", id: t.id, field: key },
        {
          id: "week-" + t.id + "-" + key,
          priority: "再完善",
          problem:
            "任务 " + (i + 1) + (key === "action" ? " 还没有具体操作" : " 的交付材料不够具体"),
          why: "只说完成或留截图，导师无法知道检验了哪条规则。",
          action: "限定一个操作和一份可复核的材料。请先确认建议与这项任务相符。",
          check: "让另一人根据材料复现输入，并区分预期和实际记录。",
        },
        key === "action"
          ? week[i]?.action
          : t.action.trim()
            ? "保留「" + clip(t.action) + "」的一组输入、预期、实际记录和一处待复核的差异。"
            : week[i]?.proof,
      )
      break
    }
  }
  const urgent = (item: Finding) =>
    item.id.startsWith("conflict-") ? 0 : item.priority === "先改" ? 1 : 2
  return [...cases, ...result].sort((a, b) => urgent(a) - urgent(b))
}
