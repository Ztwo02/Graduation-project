import { reviewCase } from "../evals/review-cases"
import { localCatalog } from "../web/lib/catalog"
import { published } from "../web/lib/model"
import { reviewTrial } from "../web/lib/mentor-agent"
import { outcomes } from "../web/lib/notebook"
import { nextCheck } from "../web/lib/review"
import { activeService, environmentOptions } from "../web/lib/provider"
import { serviceNames } from "../web/lib/services"

// Accept only one committed fixture. No free text, batch flag or automatic retry.
async function run() {
  const sample = reviewCase(process.argv.slice(2))
  if (!sample) {
    console.error("请选择一个练习编号和一个状态。联网检查须在两者前加 --live，最多调用一次。")
    console.error("study-room-01  xiangbo-02  returns-01")
    console.error("expected  different  unsure  blocked")
    process.exitCode = 1
    return
  }
  const { live, turn } = sample
  const direction = published(localCatalog).directions.find((d) => d.id === turn.id)
  if (!direction) throw Error()
  const local = nextCheck(direction, turn.focus, turn.outcome)
  if (!local) throw Error()
  console.log(
    "虚构练习 · " + direction.studio!.choices[turn.focus].title + "\n" + local.guide.question,
  )
  console.log(
    "所选情况 · " + outcomes[turn.outcome] + "\n另写疑问 · " + (turn.question || "未填写"),
  )
  console.log(
    "本地复查 · " + local.task + "\n要留下的材料 · " + local.proof + "\n请导师确认 · " + local.ask,
  )
  if (!live) {
    console.log("仅核对本地提示，未发送请求。")
    return
  }
  const service = activeService()
  if (!service) {
    console.error("服务未配置，未发送请求。请先运行 npm run ai:check。")
    process.exitCode = 1
    return
  }
  console.log("合成示例 · " + serviceNames[service])
  const result = await reviewTrial(direction, turn, {
    ...environmentOptions(),
    metrics: ({ duration, input, output }) =>
      console.log(duration + " ms · 输入 " + input + " tokens · 输出 " + output + " tokens"),
  })
  if (result.via !== "ai") {
    console.error("没有取得可用建议，保留本地提示。", result.issue ?? "unavailable")
    process.exitCode = 1
    return
  }
  const { reason, action, question } = result.counsel
  console.log("模型建议 · " + reason + "\n" + action + "\n" + question)
  console.log("人工核对是否回应当前困难、说明了要留下的证据、避免假定观察结果。")
}
run().catch(() => {
  console.error("复盘核对未完成，请检查目录、服务配置和权限。")
  process.exitCode = 1
})
