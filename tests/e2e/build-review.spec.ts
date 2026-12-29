import { expect, test } from "@playwright/test"
import { button } from "../helpers/planner"
import { field, history, requests, section, seedReview } from "../helpers/assessment"
import {
  acceptPlan,
  build,
  enterResult,
  finishBatch,
  finishExamples,
  startBuild,
} from "../helpers/build"

test("评审新增的用例要亲自验，撤回后保留原实测，只有对应批次需重新确认", async ({ page }) => {
  test.setTimeout(85000)
  const calls = requests(page)
  const click = (name: string) => button(page, name).click()
  const expected = "甲取消，保留乙，拒绝重叠的申请。"
  await seedReview(page)
  await click("预览改法")
  await click("采纳这处修改")
  await click("预览改法")
  await field(page, "新用例的预期").fill(expected)
  await click("采纳这处修改")
  await click("本机复查")
  await section(page, "实施指导")
  await startBuild(page)
  await acceptPlan(page)
  await finishBatch(page)
  await enterResult(page, "模拟练习 · 拒绝重叠预约，返回 B01", "演示日志 1")
  await click("保存实测记录")
  await finishExamples(page)
  await click("继续第 2 批")
  await expect(build(page)).toContainText("第 2 批 · 开发任务")
  await finishBatch(page)
  const examples = page.locator(".build-cases button")
  await expect(examples).toHaveCount(2)
  await examples.first().click()
  await enterResult(page, "模拟练习 · 取消后可重订原时段", "演示日志 4")
  await click("保存实测记录")
  await examples.last().click()
  await expect(build(page)).toContainText(expected)
  await expect(field(page, "实际结果")).toHaveValue("")
  await expect(field(page, "证据位置")).toHaveValue("")
  await expect(button(page, "确认本批验收")).toBeDisabled()
  const actual = "模拟练习 · 申请被拒绝，甲已取消，乙仍有效"
  await enterResult(page, actual, "演示日志 5")
  await click("保存实测记录")
  await click("确认本批验收")
  await expect(build(page)).toContainText("已自验 2 / 2 批")

  await section(page, "方案评审")
  await history(page).click()
  await button(page, "撤回这次修改").first().click()
  await section(page, "实施指导")
  await expect(build(page)).toContainText("已自验 1 / 2 批")
  await page.reload()
  await expect(build(page)).toContainText("已自验 1 / 2 批")
  await click("导出实施单")
  await expect(page.locator(".build-share input:checked")).toHaveCount(0)
  const past = page.getByRole("checkbox", { name: /历史.*仅取消甲/ })
  await past.check()
  const preview = page.locator(".cs-document")
  await expect(preview).toContainText("历史记录，不计入当前验收")
  await expect(preview).toContainText(expected)
  await expect(preview).toContainText(actual)
  await expect(preview).not.toContainText("演示日志")
  expect(calls).toEqual([])
})
