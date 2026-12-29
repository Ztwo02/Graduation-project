// Preload only in the dedicated Playwright server. Exercise the entire Next
// route, SDK, serialization and validation without any remote network calls.
import { designReply } from "./mock-design.mjs"
import { responseFromOpenAI } from "./response.mjs"
if (process.env.OPENAI_API_KEY !== "mock-only" || process.env.AI_PROVIDER !== "openai") {
  throw Error("测试服务拒绝读取真实配置")
}
const local = globalThis.fetch
globalThis.fetch = async (url, init) => {
  const endpoint = new URL(typeof url === "object" && "url" in url ? url.url : url)
  if (endpoint.hostname === "127.0.0.1" || endpoint.hostname === "localhost")
    return local(url, init)
  if (
    endpoint.href !== "https://api.openai.com/v1/responses" ||
    init?.method !== "POST" ||
    new Headers(init.headers).get("authorization") !== "Bearer mock-only"
  )
    throw Error("拒绝访问远程服务")
  const data = JSON.parse(init.body)
  const spec = data.text.format
  if (
    data.store !== false ||
    !spec.strict ||
    data.tools?.length ||
    data.previous_response_id ||
    data.model !== "gpt-5-mini" ||
    data.input.some((i) => JSON.stringify(i).includes("不发送给模型的内容"))
  )
    throw Error("请求结构或隐私范围不符")
  const payload = JSON.stringify(data.input)
  if (payload.includes("模拟频率限制"))
    return Response.json({ error: { message: "unavailable" } }, { status: 429 })
  if (payload.includes("模拟返回错误"))
    return responseFromOpenAI({ id: "bad-id", question: "无依据内容" })
  if (spec.name === "assess_design")
    return responseFromOpenAI(designReply(spec, data.input.at(-1).content))
  if (spec.name === "extract_constraints")
    return responseFromOpenAI({
      field: "design",
      industry: "retail",
      weeks: 8,
      budget: null,
      level: null,
      teamSize: null,
      excluded: [],
    })
  if (spec.name === "choose_topics")
    return responseFromOpenAI({
      items: [
        { id: "herbal-01", angle: "method" },
        { id: "pear-01", angle: "scope" },
        { id: "coffee-01", angle: "firstWeek" },
      ],
    })
  const allowed = spec.schema.properties.id.enum
  if (!allowed.includes("study-room-01")) throw Error("测试条件改变")
  if (spec.name === "review_trial") {
    if (
      !payload.includes("与预期不同") ||
      payload.includes("私人笔记") ||
      payload.includes("图书馆三楼")
    )
      throw Error("越过复盘授权")
    return responseFromOpenAI({
      id: "study-room-01",
      focus: payload.includes("模拟换题") ? 1 : 0,
      reason: "座位变化和时间变化需要分别核对。",
      action: "保持座位不变，把两个时段画在同一条分钟刻度上。",
      question: "提前一分钟时，两个时段在哪里重叠？",
    })
  }
  if (spec.name === "mentor_focus")
    return responseFromOpenAI({
      id: "study-room-01",
      focus: 0,
      reason: "你会编程，可以从两个预约时段怎样衔接入手。",
      action: "画出两个时段，在旁边写上开始和结束时刻。",
      question: "你最想先检验哪一种预约变化？",
    })
  if (
    spec.name === "refine_project" &&
    allowed.length === 1 &&
    payload.includes("一楼靠窗座位") &&
    payload.includes("正好相接")
  )
    return responseFromOpenAI({
      id: "study-room-01",
      focus: 0,
      reason: "先约定座位在上一场结束时能否马上交接。",
      action: "把开始时间放在刚好相接和提前半小时两个位置。",
      question: "如果交接需要留出空档，你准备把它算在哪一段？",
    })
  if (
    spec.name === "refine_project" &&
    allowed.length === 1 &&
    payload.includes("取消一条") &&
    payload.includes("图书馆三楼")
  )
    return responseFromOpenAI({
      id: "study-room-01",
      focus: 1,
      reason: "你的困难在取消后是否误放其他座位，可以先固定时间。",
      action: "只取消一条预约，再逐座核对能不能重订。",
      question: "哪一个座位的状态必须保持不变？",
    })
  throw Error("测试发现意外调用")
}
