import { activeService, environmentOptions, parseProfile } from "../web/lib/provider"
import { serviceNames } from "../web/lib/services"

async function check() {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length === 1 && args[0] !== "--live"))
    throw Error("只接受 --live 参数。")
  const live = args[0] === "--live"
  const service = activeService()
  if (!service) {
    console.log(
      "尚未启用 AI。请检查 web/.env.local 中的 ENABLE_AI、AI_PROVIDER、对应的密钥与模型配置。未发送请求。",
    )
    if (live) process.exitCode = 1
    return
  }
  const options = environmentOptions()
  console.log("已选择 " + serviceNames[service] + "（" + options.model + "）。")
  if (!live) {
    console.log(
      "本次只检查配置，没有验证密钥。要发送一条可能计费的虚构输入，请运行 npm run ai:check -- --live。",
    )
    return
  }
  const answer = await parseProfile("计算机专业，校园预约，四周，零预算，单人完成。", {
    ...options,
    metrics: ({ input, output, duration }) =>
      console.log(
        "输入 " + input + " tokens，输出 " + output + " tokens，耗时 " + duration + " ms。",
      ),
  })
  if (answer.via !== "ai")
    throw Error(
      "未获得有效的模型输出（" + answer.issue + "）。请检查服务地区、项目权限、额度与模型。",
    )
  console.log("已收到结构化结果。请在网站内核对实际建议。")
}
check().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "检查未完成。")
  process.exitCode = 1
})
