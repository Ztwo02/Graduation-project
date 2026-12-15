import { mentoringCases } from "../evals/mentor-cases"
import { localCatalog } from "../web/lib/catalog"
import { consult } from "../web/lib/mentor-agent"
import { fromMessage, planLesson, rankPaths } from "../web/lib/planner"
import { activeService, environmentOptions, type ModelOptions } from "../web/lib/provider"
import { serviceNames } from "../web/lib/services"
import { issues } from "../web/lib/selection"

// Never forward command-line text. An explicit --live can replay exactly one
// committed, synthetic scenario. A mismatch before refinement stops the run.
async function replay() {
  const args = process.argv.slice(2)
  const live = args[0] === "--live"
  const key = live ? args[1] : (args[0] ?? "study-room-01")
  const example = mentoringCases.find(([id]) => id === key)
  if (!example || args.length > (live ? 2 : 1)) {
    console.error("请选择一个预设编号。联网验证须显式写 --live 和一个编号，最多发起两次模型调用。")
    console.error(mentoringCases.map(([id]) => id).join("  "))
    process.exitCode = 1
    return
  }
  const [id, focus, text, subject, aim] = example
  const profile = fromMessage(text)
  const pick = rankPaths(localCatalog, profile)[0]
  if (pick.item.id !== id || pick.focus !== focus) throw Error()
  const plan = planLesson(localCatalog, id, profile, { focus, subject, aim })
  console.log("虚构用例 · " + text)
  console.log("参考方向 · " + pick.item.title + "\n" + pick.why)
  console.log(
    "自选问题 · " +
      plan.draft.question +
      "\n今天先做 · " +
      plan.today +
      "\n留下 · " +
      plan.timeline[0].proof,
  )
  if (!live) {
    console.log("本次按本地规则核对，未发送模型请求。")
    return
  }
  const service = activeService()
  if (!service) {
    console.error("服务未配置，未发送模型请求。请先运行 npm run ai:check。")
    process.exitCode = 1
    return
  }
  const opts: ModelOptions = {
    ...environmentOptions(),
    metrics: ({ operation, duration, input, output }) =>
      console.log(
        [
          operation,
          duration + " ms",
          "输入 " + input + " tokens",
          "输出 " + output + " tokens",
        ].join(" · "),
      ),
  }
  console.log(serviceNames[service] + " · " + opts.model + " · 合成材料，非学生记录")
  const step = await consult(localCatalog, { stage: "select", profile }, opts)
  if (step.via !== "ai") {
    console.error(issues[step.issue ?? "unavailable"])
    process.exitCode = 1
    return
  }
  console.log(
    "首轮建议 · " + step.counsel.id + " · " + step.counsel.reason + "\n" + step.counsel.question,
  )
  if (step.counsel.id !== id) {
    console.error("与参考方向不同。请人工评阅，已停止第二轮。")
    process.exitCode = 1
    return
  }
  const next = await consult(
    localCatalog,
    { stage: "refine", profile, id, focus, subject, answer: aim },
    opts,
  )
  if (next.via !== "ai") {
    console.error(issues[next.issue ?? "unavailable"])
    process.exitCode = 1
    return
  }
  console.log("虚构回答 · " + subject + " · " + aim)
  console.log("建议切口 · " + pick.item.studio.choices[next.counsel.focus].title)
  console.log(next.counsel.reason + "\n" + next.counsel.action + "\n" + next.counsel.question)
  console.log("请人工复核是否回应了困难、遵守资源限制，学生能否据此开始。")
}
replay().catch(() => {
  console.error("用例未完成，请核对本地资料、配置和服务权限。")
  process.exitCode = 1
})
