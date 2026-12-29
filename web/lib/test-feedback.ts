import { caseKinds, type Blueprint, type Feature, type TestExample } from "./blueprint"
import type { Finding, WriteHint } from "./design-feedback"
import type { Probe } from "./design-probes"
import { completeCase } from "./design-review"
import { guidance } from "./technical-guidance"
const vague =
  /^(?:输出|运行|处理|显示|返回|执行|操作|结果|测试|功能)?(?:正确|正常|成功|符合预期|没问题|可以|通过|失败|错误|异常|无误|ok|无异常|正确的结果)[。.!！]?$/iu

// A student is expected to rephrase the example. Never flag a difference
// in wording alone as a reason to revert to the editorial answer.
function decision(value: string) {
  if (/^(?:应当|应该|应)?(?:拒绝|不允许|不予放行|禁止)/u.test(value.trim())) return "deny"
  if (/^(?:应当|应该|应)?(?:允许|放行|接受)/u.test(value.trim())) return "allow"
}
function knownTest(probe: Probe, f: Feature, c: TestExample) {
  if (!probe) return
  const { one, two, first, second, entry } = probe
  const expected = f.id === one.id ? first : f.id === two.id ? second : undefined
  if (expected && expected.input === c.input) return expected.expected
  if (f.id === two.id && c.input === entry.input) return entry.expected
}

export function reviewCases(b: Blueprint, core: Feature[], probe: Probe, write: WriteHint) {
  const result: Finding[] = []
  const cues = guidance[b.track]
  for (const [i, c] of b.cases.entries()) {
    if (!c.feature)
      result.push({
        id: "unpaired-" + c.id,
        priority: "先改",
        part: "cases",
        row: c.id,
        label: "用例" + (i + 1),
        problem: "这组输入没有对应的功能",
        why: "无法判断应该调用哪个模块，也不会计入首版覆盖。",
        action: "为这条测试选一个关联功能。如果还没有合适的功能，先补一条处理规则。",
        check: "核对调用预览中的模块和数据是否对应这条输入。",
      })
  }
  for (const f of core) {
    const tests = b.cases.filter((c) => c.feature === f.id)
    const name = f.name.trim()
      ? "「" + f.name.trim().slice(0, 20) + "」"
      : "功能" + (b.features.indexOf(f) + 1)
    const seen = new Map<string, TestExample>()
    for (const c of tests) {
      const target = { group: "cases" as const, id: c.id, feature: c.feature, kind: c.kind }
      if (!completeCase(c)) {
        // A completely blank new form is easier to start with a single normal test.
        if (
          !f.name.trim() ||
          (!c.input.trim() &&
            !c.expected.trim() &&
            c.kind !== "normal" &&
            !tests.some(completeCase))
        )
          continue
        const hasInput = !!c.input.trim()
        write(
          { ...target, field: hasInput ? "expected" : "input" },
          {
            id: "empty-" + c.id + "-" + hasInput,
            priority: "先改",
            problem: name + "的" + caseKinds[c.kind] + "测试还缺" + (hasInput ? "预期" : "输入"),
            why: hasInput
              ? "先写预期才能独立判断真实输出是否合理。"
              : "缺少初始状态或具体操作，其他人无法重放同一用例。",
            action: hasInput
              ? "按规则先手算输出。写出允许或拒绝、返回的值和应保留的状态。"
              : "给出操作前的状态、具体参数和操作顺序。" + cues.question,
            check: "先遮住预期，按规则走一遍。检查输入能否推出唯一结果。",
          },
          hasInput ? knownTest(probe, f, c) : undefined,
        )
        continue
      }
      const prior = seen.get(c.input.trim())
      if (prior) {
        const conflict = prior.expected.trim() !== c.expected.trim()
        const before = "用例" + (b.cases.indexOf(prior) + 1)
        const current = "用例" + (b.cases.indexOf(c) + 1)
        write(
          { ...target, field: "input" },
          {
            id: "conflict-" + c.id,
            priority: "先改",
            problem:
              before + "与" + current + (conflict ? "输入相同，预期却不同" : "重复验证同一件事"),
            why: conflict
              ? before +
                "预期为“" +
                prior.expected +
                "”，" +
                current +
                "却为“" +
                c.expected +
                "”。按当前条件无法判断哪个结果应当成立。"
              : "同样的条件和结果没有检验新的情况。",
            action: conflict
              ? "若前置状态不同，在这里补上区分两次调用的条件。若条件确实相同，回到用例核对两条预期。"
              : "只改一个条件，让这次输入跨过一个边界，再按规则核对预期。",
            check: "分别用两条完整输入手算。相同条件应得到相同预期，改变条件时要能解释差异。",
          },
          c.input,
        )
        continue
      }
      seen.set(c.input.trim(), c)
      const reference = knownTest(probe, f, c)
      const simple = vague.test(c.expected.trim())
      const proposed = decision(c.expected)
      const intended = reference && decision(reference)
      if (simple || (proposed && intended && proposed !== intended)) {
        write(
          { ...target, field: "expected" },
          {
            id: "expected-" + c.id,
            priority: simple ? "先改" : "再完善",
            problem: simple ? "预期结果还不能直接核对" : "同一输入的放行条件与示例相反",
            why: simple
              ? "「" + c.expected + "」没有说明" + name + "应该返回哪个值或改变什么状态。"
              : "处理规则和输入仍与示例相同，但放行与拒绝的判断相反。请确认是否改变了规则。",
            action: reference
              ? "核对当前规则是否符合这项预期。“" +
                reference +
                "” 如果你的规则不同，请保留自己的答案。"
              : "写出具体可观察的结果，例如返回哪个编号、数量如何变、失败时哪些记录保持不变。",
            check:
              "固定输入「" + c.input + "」，列出一个不应出现的结果，检查这条预期能否把它排除。",
          },
          reference,
        )
      }
    }
    if (!f.name.trim()) continue
    const complete = tests.filter(completeCase)
    const wanted = !tests.some((c) => c.kind === "normal")
      ? "normal"
      : complete.length && !tests.some((c) => c.kind !== "normal")
        ? "edge"
        : undefined
    if (!wanted) continue
    const added =
      wanted === "edge" &&
      probe?.two.id === f.id &&
      !tests.some((c) => c.input.trim() === probe.entry.input.trim())
        ? probe.entry
        : undefined
    const kind = added?.kind === "invalid" ? "invalid" : wanted
    const sample =
      kind === "normal"
        ? probe?.one.id === f.id
          ? probe.first
          : probe?.two.id === f.id
            ? probe.second
            : undefined
        : added
    result.push({
      id: "missing-" + f.id + "-" + wanted,
      part: "cases",
      label: "功能" + (b.features.indexOf(f) + 1) + " · " + caseKinds[kind] + "用例",
      priority: kind === "normal" ? "先改" : "再完善",
      row: tests[0]?.id,
      problem: name + "还缺" + (kind === "normal" ? "常规用例" : "边界或异常用例"),
      why:
        (added &&
        complete.some(
          (c) => c.input === probe?.second.input && c.expected === probe?.second.expected,
        )
          ? added.risk
          : undefined) ??
        (kind === "normal"
          ? "缺少一次正常操作的基准，边界结果就没有对照。"
          : "已有预期只能说明准备怎样验证常规路径，首版覆盖数没有反映边界是否测过。"),
      evidence: complete[0] && complete[0].input + " → " + complete[0].expected,
      action: sample
        ? "用虚构输入试一次。“" + sample.input + "” 预期为“" + sample.expected + "”"
        : kind === "normal"
          ? "写下最简单的一次有效输入，并手算应得到的结果。"
          : "从原来的输入只改一个条件，让它刚好触到限制。" + cues.question,
      check:
        added?.check ??
        "把新旧两条用例并排运行，单独记录真实输出。若结果不合预期，先复查判断条件。",
      patch: {
        kind: "example",
        value: {
          id: "",
          feature: f.id,
          kind,
          input: sample?.input ?? "",
          expected: sample?.expected ?? "",
        },
      },
    })
  }
  return result
}
