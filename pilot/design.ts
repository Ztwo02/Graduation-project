import { designCase, designCases } from "../evals/design-cases"
import {
  assessmentTurnSchema,
  assessmentRequest,
  byteCount,
  requestLimit,
} from "../web/lib/design-contract"
import { assessDesign } from "../web/lib/design-agent"
import { activeService, environmentOptions } from "../web/lib/provider"
import { serviceNames } from "../web/lib/services"

async function run() {
  const sample = designCase(process.argv.slice(2))
  if (!sample) {
    console.error("仅允许一个固定的虚构练习。联网时在编号前加 --live，最多一次。")
    console.error(designCases.map((x) => x.id).join("  "))
    process.exitCode = 1
    return
  }
  const turn = assessmentTurnSchema.parse(sample.turn)
  const service = activeService()
  if (byteCount(assessmentRequest(turn, service ?? "openai")) > requestLimit) throw Error()
  console.log("虚构方案 · " + sample.id + "\n" + JSON.stringify(turn, null, 2))
  console.log("人工核对要点（不发给模型）\n" + sample.criterion)
  if (!sample.live) {
    console.log("本次仅预览固定样例，未调用模型。")
    return
  }
  if (!service) {
    console.error("服务未开启或未配置，未调用模型。请先运行 npm run ai:check。")
    process.exitCode = 1
    return
  }
  console.log("单次试评 · " + serviceNames[service])
  const result = await assessDesign(turn, {
    ...environmentOptions(),
    metrics: ({ duration, input, output }) =>
      console.log(duration + " ms · 输入 " + input + " tokens · 输出 " + output + " tokens"),
  })
  if (result.via !== "ai") {
    console.error("服务未返回可用意见，本次检查结束。", result.issue)
    process.exitCode = 1
    return
  }
  for (const n of result.notes) {
    console.log("\n" + n.priority + " · " + n.target + " · " + n.problem)
    console.log(
      "原文依据 · " +
        (n.evidence || "原文为空") +
        "\n影响 · " +
        n.why +
        "\n修改稿 · " +
        n.suggestion +
        "\n验证办法 · " +
        n.check,
    )
  }
  if (!result.notes.length) {
    console.error("未给出意见。本样例有预置问题，请记录可能的漏报。")
    process.exitCode = 1
  } else console.log("结构核对完毕。请人工判断是否找对问题、修改可实施、验证办法可区分结果。")
}
run().catch(() => {
  console.error("未能完成技术方案试评。请核对配置和虚构样例。")
  process.exitCode = 1
})
