import { test, expect, type Page } from "@playwright/test"
import { button, workbench } from "../helpers/planner"
import {
  allowOnce,
  field,
  requests,
  review,
  section,
  seedReview,
  selectCase,
} from "../helpers/assessment"

const note = {
  priority: "先改",
  target: "用例1·预期结果",
  evidence: "输出正常",
  problem: "预约时段有重叠却没有判定规则",
  why: "只写输出正常，无法判断是否允许预约。",
  suggestion: "拒绝预约并给出冲突时段。",
  check: "改成刚好相邻再比较两次的结果。",
}
const response = { via: "ai", notes: [note] }
async function holdResponse(page: Page) {
  let deliver!: () => void
  const gate = new Promise<void>((resolve) => {
    deliver = resolve
  })
  let finished!: () => void
  const replied = new Promise<void>((resolve) => {
    finished = resolve
  })
  await page.route("**/api/coach", async (route) => {
    await gate
    await route.fulfill({ json: response }).catch(() => {})
    finished()
  })
  const arrival = page.waitForRequest("**/api/coach")
  await allowOnce(page)
  await button(page, "确认发送一次").click()
  await arrival
  return async () => {
    deliver()
    await replied
  }
}

test("不采信越界字段或无依据的回复，失败与限额均须重新许可，也能继续本机评审", async ({ page }) => {
  const calls = requests(page)
  await seedReview(page, true)
  await selectCase(page)
  for (const [index, json] of [
    { via: "ai", notes: [{ ...note, target: "我的改法" }] },
    { via: "ai", notes: [{ ...note, evidence: "未选文字" }] },
    { via: "ai", notes: [{ ...note, suggestion: "实测结果显示冲突率降低。" }] },
    { via: "ai", notes: [{ ...note, actions: ["replace"] }] },
    { via: "rules", issue: "quota" },
  ].entries()) {
    await page.route("**/api/coach", (r) => r.fulfill({ json }), { times: 1 })
    await allowOnce(page)
    const reply = page.waitForResponse("**/api/coach")
    await button(page, "确认发送一次").click()
    await reply
    await expect(page.locator(".assessment-message")).toContainText(index < 4 ? "丢弃" : "额度")
    await expect(button(page, "确认发送一次")).toBeDisabled()
    await expect(page.locator(".assessment-permit input:checked")).toHaveCount(0)
    await expect(review(page)).not.toContainText(note.problem)
    expect(calls).toHaveLength(index + 1)
  }
  await button(page, "返回本机检查").click()
  await expect(page.locator(".assessment-entry").first()).toBeVisible()
  expect(JSON.parse((await workbench(page))["design-reviews-v1"] ?? "{}")).toEqual({})
})
test("取消与切换章节后忽略迟到建议，不保留本次授权或模型标记", async ({ page }) => {
  await seedReview(page, true)
  await selectCase(page)
  const release = await holdResponse(page)
  await button(page, "停止等待").click()
  await release()
  await expect(review(page)).toContainText("迟到的回复不会写入")
  await expect(review(page)).not.toContainText(note.problem)
  const again = await holdResponse(page)
  await section(page, "首周任务")
  await again()
  await section(page, "方案评审")
  await button(page, "AI 评审").click()
  await expect(review(page)).toContainText("已选 0 个字段")
  expect(JSON.parse((await workbench(page))["design-reviews-v1"] ?? "{}")).toEqual({})
})
test("在途请求遇到另一页改稿会作废，不能向新稿绑定旧建议", async ({ page, context }) => {
  await seedReview(page, true)
  await selectCase(page)
  const release = await holdResponse(page)
  const other = await context.newPage()
  await other.goto(page.url())
  await section(other, "测试用例")
  await field(other, "预期结果").first().fill("由另一页修订的新预期")
  await expect(review(page)).toContainText("已在别处修改")
  await release()
  await expect(review(page)).toContainText("已选 0 个字段")
  await expect(review(page)).not.toContainText(note.problem)
  expect((await workbench(page))["designs-v1"]).toContain("由另一页修订的新预期")
  await other.close()
})
test("发送前或接收时作品已变，暂停旧方案的评审，保留本机文字", async ({ page }) => {
  const calls = requests(page)
  for (const moment of ["before", "after"]) {
    await seedReview(page, true)
    await selectCase(page)
    let changed = moment === "before"
    await page.route("**/api/catalog", (route) =>
      changed ? route.fulfill({ json: { version: "f".repeat(64) } }) : route.continue(),
    )
    await page.route("**/api/coach", (route) => {
      changed = true
      return route.fulfill({ json: response })
    })
    await allowOnce(page)
    await button(page, "确认发送一次").click()
    await expect(review(page)).toContainText("已暂停 AI 评审")
    await expect(review(page)).not.toContainText(note.problem)
    expect(calls).toHaveLength(moment === "before" ? 0 : 1)
    expect((await workbench(page))["designs-v1"]).toContain("输出正常")
    expect(JSON.parse((await workbench(page))["design-reviews-v1"] ?? "{}")).toEqual({})
    await page.unroute("**/api/catalog")
    await page.unroute("**/api/coach")
  }
})

test("本机与 AI 的暂不处理各自恢复，清除和重评都不能带回上一轮的跳过按钮", async ({ page }) => {
  await seedReview(page, true)
  await page.route("**/api/coach", (r) => r.fulfill({ json: response }))
  const restore = button(page, "重新显示暂不处理的 1 项")
  const local = review(page).getByRole("button", { name: /^本机检查/ })
  await button(page, "暂不处理").click()
  await selectCase(page)
  for (const action of ["重新评审", "清除本轮建议与选择"]) {
    await allowOnce(page)
    await button(page, "确认发送一次").click()
    await expect(review(page)).toContainText(note.problem)
    await button(page, "暂不处理").click()
    await expect(restore).toBeVisible()
    await local.click()
    await expect(restore).toBeVisible()
    await button(page, "AI 评审").click()
    await restore.click()
    await expect(review(page)).toContainText(note.problem)
    await button(page, "暂不处理").click()
    await button(page, action).click()
    await expect(restore).toHaveCount(0)
    await expect(review(page)).not.toContainText(note.problem)
    if (action === "重新评审") await button(page, "核对所选内容").click()
  }
  await local.click()
  await expect(restore).toBeVisible()
  await restore.click()
  await expect(restore).toHaveCount(0)
})
