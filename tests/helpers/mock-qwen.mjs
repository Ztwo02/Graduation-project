/** Used only by the isolated production server. Block all other external requests. */
import { designReply } from "./mock-design.mjs"
if (process.env.AI_PROVIDER !== "qwen" || process.env.DASHSCOPE_API_KEY !== "mock-only")
  throw Error("测试服务拒绝读取真实配置")
const local = globalThis.fetch
globalThis.fetch = async (url, init) => {
  const endpoint = new URL(typeof url === "object" && "url" in url ? url.url : url)
  if (["127.0.0.1", "localhost"].includes(endpoint.hostname)) return local(url, init)
  if (
    endpoint.href !== "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions" ||
    new Headers(init?.headers).get("authorization") !== "Bearer mock-only" ||
    init?.method !== "POST"
  )
    throw Error("拒绝访问远程服务")
  const data = JSON.parse(init.body)
  const input = data.messages.at(-1).content
  const spec = data.response_format.json_schema
  if (spec.name === "assess_design") {
    const reply = designReply(spec, input)
    return Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })
  }
  const task = JSON.parse(input)
  if (
    data.response_format.json_schema.name !== "review_trial" ||
    task.id !== "xiangbo-02" ||
    task.focus !== 0 ||
    task.challenge !== "还不能判断" ||
    task.question !== "" ||
    JSON.stringify(data).includes("不发送的私人记录")
  )
    throw Error("请求结构或隐私范围不符")
  const answer = {
    id: task.id,
    focus: task.focus,
    reason: "要分清局部图被遮住还是看不清。",
    action: "只露出相邻两面，标出图文同时出现的位置。",
    question: "换一次折法后，最先看见的是哪一面？",
  }
  return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] })
}
