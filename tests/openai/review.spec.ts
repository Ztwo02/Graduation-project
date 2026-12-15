import { test, expect, type Page } from "@playwright/test"
import { audit } from "../helpers/accessibility"
import { button, describeInterest, pick, save, workbench } from "../helpers/planner"

async function ready(p: Page) {
  await describeInterest(p)
  await pick(p)
  await save(p)
  await p.getByLabel("实际看到了什么").fill("私人笔记，不发送给模型的内容")
  await button(p, "与预期不同").click()
  await button(p, "请 AI 帮我复查").click()
}
const allowed = (p: Page) => p.getByLabel("学校和导师允许我使用 AI 复盘")
const consent = (p: Page) => p.getByLabel(/我同意仅本次/)
const send = (p: Page) => button(p, "确认发送一次")
test("独立预览并授权这一次请求，不自动读取记录或使用选题阶段的许可", async ({ page }) => {
  const calls: string[] = []
  page.on("request", (r) => {
    if (r.url().includes("api/coach")) calls.push(r.postData() ?? "")
  })
  await ready(page)
  await expect(send(page)).toBeDisabled()
  await allowed(page).check()
  await consent(page).check()
  const field = page.locator("#review-question")
  await field.fill("微信号 test123")
  await expect(consent(page)).not.toBeChecked()
  await expect(send(page)).toBeDisabled()
  await expect(page.locator(".review-coach [role=alert]")).toBeVisible()
  await field.fill("相邻的两场如何复查？")
  await expect(page.locator(".review-payload")).toContainText("相邻的两场如何复查")
  await expect(page.locator(".review-payload")).not.toContainText("私人笔记")
  await consent(page).check()
  await audit(page, "独立的复查许可")
  expect(calls).toEqual([])
  await send(page).click()
  await expect(page.locator(".review-coach .mentor-copy")).toContainText("分钟刻度")
  expect(calls).toHaveLength(1)
  expect(JSON.parse(calls[0])).toEqual({
    mode: "review",
    service: "openai",
    consent: true,
    permitted: true,
    turn: { id: "study-room-01", focus: 0, outcome: "different", question: "相邻的两场如何复查？" },
  })
  await expect(page.getByLabel("实际看到了什么")).toHaveValue("私人笔记，不发送给模型的内容")
  await expect(page.getByLabel("准备怎么改")).toHaveValue("")
  await expect(page.locator(".plan-handoff")).toContainText("OpenAI 曾辅助")
  await audit(page, "AI 复查追问")
  const data = await workbench(page)
  expect(JSON.stringify(data)).not.toMatch(/consent|permitted|相邻的两场|分钟刻度/)
  expect(data["projects-v1"]).toContain('"aided":"OpenAI"')
  await button(page, "收起建议").click()
  await button(page, "请 AI 帮我复查").click()
  await expect(allowed(page)).not.toBeChecked()
  await expect(consent(page)).not.toBeChecked()
  await expect(field).toHaveValue("")
  await button(page, "还不能判断").click()
  await expect(field).toHaveCount(0)
  expect(calls).toHaveLength(1)
})
test("拒绝换题，停止等待后丢弃迟到回复，仍可按本地提示记录", async ({ page }) => {
  await ready(page)
  await page.locator("#review-question").fill("模拟换题")
  await allowed(page).check()
  await consent(page).check()
  await send(page).click()
  await expect(page.locator(".review-coach [role=status]")).toContainText("本地提示")
  await expect(page.locator(".mentor-copy")).toHaveCount(0)
  await expect(consent(page)).not.toBeChecked()
  await page.route("**/api/coach", async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await r
      .fulfill({
        json: {
          via: "ai",
          counsel: {
            id: "study-room-01",
            focus: 0,
            reason: "不应显示的旧建议",
            action: "检查相邻时间",
            question: "迟到的信息吗？",
          },
        },
      })
      .catch(() => {})
  })
  await page.locator("#review-question").fill("")
  await allowed(page).check()
  await consent(page).check()
  const req = page.waitForRequest("**/api/coach")
  await send(page).click()
  await req
  await button(page, "停止等待，回到本地提示").click()
  await expect(page.locator(".trial-tip")).toContainText("差异")
  await page.getByLabel("准备怎么改").fill("我自己核对")
  await page.waitForTimeout(500)
  await expect(page.locator(".mentor-copy")).toHaveCount(0)
  expect((await workbench(page))["projects-v1"]).toContain('"aided":false')
})
