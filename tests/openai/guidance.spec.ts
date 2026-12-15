import { expect, test, type Page } from "@playwright/test"
import { audit } from "../helpers/accessibility"
import { button, describeInterest, pick, planURL, save, workbench } from "../helpers/planner"

const permitted = (p: Page) => p.getByRole("checkbox", { name: /学校和导师/ })
const consent = (p: Page) => p.getByRole("checkbox", { name: /我同意本轮.*OpenAI/ })
async function agree(p: Page) {
  await permitted(p).check()
  await consent(p).check()
}

test("服务端真实路由经 Agents SDK 给出两次追问，只有主动采纳才变更，依据与笔记留在本机", async ({
  page,
}) => {
  const calls: string[] = []
  page.on("request", (req) => {
    if (req.url().includes("/api/coach")) calls.push(req.postData() ?? "")
  })
  await describeInterest(page)
  await expect(page.locator(".plan-consent")).toContainText("OpenAI API")
  await permitted(page).check()
  await button(page, "找适合我的方向").click()
  await expect(page.locator(".recommended-study")).toBeVisible()
  expect(calls).toHaveLength(0)
  await button(page, "调整条件").click()
  await consent(page).check()
  await button(page, "找适合我的方向").click()
  await expect(page.locator(".mentor-copy")).toContainText("预约变化")
  expect(calls).toHaveLength(1)
  expect(JSON.parse(calls[0])).toMatchObject({
    mode: "mentor",
    service: "openai",
    consent: true,
    permitted: true,
    turn: { stage: "select" },
  })
  await button(page, "用这个方向定题").click()
  await button(page, "图书馆三楼").click()
  await page.getByLabel("你最想先检验哪一种预约变化？").fill("取消一条以后其他预约不应该失效")
  await page.locator(".criterion textarea").fill("不发送给模型的内容")
  await button(page, "请 AI 帮我缩小范围").click()
  await expect(page.locator(".mentor-copy")).toContainText("误放其他座位")
  const left = page.locator(".focus-options input").first()
  await expect(left).toBeChecked()
  await button(page, "采纳「取消预约后的座位释放」").click()
  await expect(left).not.toBeChecked()
  await expect(page.locator(".mentor-copy")).toContainText("必须保持不变")
  await page.locator(".criterion textarea").fill("取消后另一个座位仍应是已占用")
  await audit(page, "模型建议与采纳")
  await save(page)
  await expect(page.locator(".today")).toContainText("取消前后")
  await page.locator("#trial-material").fill("不发送给模型的内容")
  expect(calls).toHaveLength(2)
  expect(JSON.parse(calls[1])).toMatchObject({
    turn: { stage: "refine", id: "study-room-01", subject: "图书馆三楼", focus: 0 },
  })
  expect(calls.join(" ")).not.toMatch(
    /不发送给模型的内容|criterion|mock-only|record|draft|api_key/i,
  )
  const data = await workbench(page)
  expect(data["projects-v1"]).toContain('"aided":"OpenAI"')
  expect(JSON.stringify(data)).not.toMatch(/mock-only|最想先检验|误放其他座位|consent|我学计算机/)
  await button(page, "带到讨论单").click()
  await expect(page.getByLabel("AI 使用说明")).toHaveValue(/OpenAI/)
  await expect(page.locator("#field-method")).toHaveValue(/另一个座位仍应是已占用/)
  await page.reload()
  await expect(page.getByLabel("AI 使用说明")).toHaveValue(/OpenAI/)
  await page.goto(planURL + "&direction=study-room-01")
  await expect(permitted(page)).not.toBeChecked()
  await expect(consent(page)).not.toBeChecked()
  expect(calls).toHaveLength(2)
})

for (const [input, notice] of [
  ["模拟频率限制", "请求较密"],
  ["模拟返回错误", "未通过核对"],
]) {
  test("模型异常时解释回退并继续本地选题 · " + input, async ({ page }) => {
    await describeInterest(page)
    await agree(page)
    await page.getByLabel("兴趣或想解决的问题").fill("自习室座位预约，" + input)
    await button(page, "找适合我的方向").click()
    await expect(page.locator(".anchor-warning").first()).toContainText(notice)
    await expect(page.locator(".mentor-copy")).toHaveCount(0)
    await button(page, "用这个方向定题").click()
    await page.locator(".use-example button").first().click()
    await save(page)
    expect((await workbench(page))["projects-v1"]).toContain('"aided":false')
  })
}
test("停用在途请求后不展示晚到的回答，也不继承授权", async ({ page }) => {
  let count = 0
  let resume!: () => void
  const wait = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.route("**/api/coach", async (r) => {
    count++
    await wait
    await r
      .fulfill({
        json: {
          via: "ai",
          counsel: {
            id: "study-room-01",
            focus: 0,
            reason: "这个建议已过期。",
            action: "重新画出占用时段。",
            question: "边界应该在哪里？",
          },
        },
      })
      .catch(() => {})
  })
  await describeInterest(page)
  await agree(page)
  await button(page, "找适合我的方向").click()
  await expect.poll(() => count).toEqual(1)
  await button(page, "停止并使用本地步骤").click()
  resume()
  await expect(page.locator(".recommended-study")).toBeVisible()
  await expect(page.locator(".mentor-copy")).toHaveCount(0)
  await button(page, "调整条件").click()
  await expect(permitted(page)).not.toBeChecked()
  await expect(consent(page)).not.toBeChecked()
  await pick(page)
  await expect(button(page, "请 AI 帮我缩小范围")).toHaveCount(0)
  expect(count).toEqual(1)
})
test("助手的推荐可带入个人方案。转移条件与辅助说明，不转移聊天原文或云端授权", async ({ page }) => {
  await page.goto("/")
  await button(page, "AI 选题").click()
  const panel = page.getByRole("dialog", { name: "AI 选题助手" })
  await button(page, "AI 使用设置").click()
  await permitted(page).check()
  await panel.getByRole("checkbox", { name: /我同意本次.*OpenAI/ }).check()
  await panel.getByLabel("描述你的选题条件").fill("学设计，想做零售行业包装，会手工，八周")
  await button(page, "发送条件").click()
  await expect(panel.getByText(/AI 已整理条件/)).toBeVisible()
  await button(page, "确认条件，查看方向").click()
  const first = panel.locator("[data-choice]").first()
  await expect(first).toHaveAttribute("data-choice", "herbal-01")
  await first.getByRole("link", { name: "按我的条件定制方案" }).click()
  await expect(page.getByLabel("兴趣或想解决的问题")).toHaveValue("")
  await expect(page.getByLabel("可用周数")).toHaveValue("8")
  await expect(consent(page)).not.toBeChecked()
  await page.getByLabel("预算上限").fill("500")
  await pick(page)
  await save(page)
  await expect(page.locator(".plan-handoff")).toContainText("OpenAI 曾辅助选题")
  expect((await workbench(page))["projects-v1"]).not.toMatch(/学设计|mock-only/)
})
