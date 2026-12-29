import { expect, type Page } from "@playwright/test"
import { button } from "./planner"
import { box, field, section } from "./assessment"

export const build = (page: Page) => page.locator(".build").first()
export const observation = (page: Page) => page.getByRole("region", { name: "实测对照" })
export const stages = (page: Page) => page.getByRole("group", { name: "实施步骤" })
export const stage = (page: Page, name: string) =>
  stages(page).getByRole("button", { name: new RegExp("^" + name) })
export async function seedBuild(page: Page, id = "study-room-01") {
  await page.goto("/desk?tab=cs&direction=" + id)
  await expect(page.locator(".cs-reader")).toHaveAttribute("data-cs-route", id)
  await button(page, "用这个方向设计").click()
  await section(page, "方案评审")
  await page.locator(".cs-next").getByRole("button", { name: "实施指导" }).click()
  await expect(button(page, "起草全案表与接口")).toBeVisible()
}
export async function startBuild(page: Page) {
  await button(page, "起草全案表与接口").click()
  await expect(stage(page, "数据库设计")).toHaveAttribute("aria-current", "step")
}
export async function acceptPlan(page: Page) {
  await button(page, "确认全部表结构").click()
  await expect(stage(page, "接口设计")).toHaveAttribute("aria-current", "step")
  await button(page, "确认全部接口").click()
  await expect(stage(page, "分批开发")).toHaveAttribute("aria-current", "step")
}
export async function finishBatch(page: Page) {
  const tasks = page.locator(".build-job").getByRole("checkbox")
  const size = await tasks.count()
  expect(size).toBeGreaterThan(0)
  for (let i = 0; i < size; i++) await tasks.nth(i).check()
  await button(page, "查看本批验收").click()
}
export async function enterResult(page: Page, actual: string, evidence: string, pass = true) {
  await field(page, "实际结果").fill(actual)
  await field(page, "证据位置").fill(evidence)
  await page.getByRole("radio", { name: pass ? "通过" : "未通过", exact: true }).check()
}
export async function firstFailure(page: Page) {
  await enterResult(page, "模拟练习 · 同座 9:30 被允许，出现两条重叠预约。", "演示日志 1", false)
  await button(page, "保存实测记录").click()
  await expect(observation(page)).toContainText("初测 · 未通过")
}
export async function fixAndRetest(page: Page) {
  await button(page, "安排返工").click()
  await expect(page.locator(".build-job").last()).toBeFocused()
  const action = "把端点换成分钟。只比较同座的有效记录，较晚的开始时刻小于较早的结束时刻才算重叠。"
  await expect(box(page, "完成返工 3")).toBeDisabled()
  await field(page, "返工改法").fill(action)
  await box(page, "完成返工 3").check()
  await button(page, "复测这条用例").click()
  await expect(observation(page)).toBeFocused()
  await expect(observation(page)).toContainText(action)
  await expect(field(page, "实际结果")).toHaveValue("")
  await expect(field(page, "证据位置")).toHaveValue("")
  await enterResult(page, "模拟复测 · 拒绝申请，返回冲突编号 B01，原预约时间不变。", "演示日志 2")
  await button(page, "保存复测结果").click()
  await expect(observation(page)).toContainText("复测 · 通过")
}
export async function finishExamples(page: Page) {
  for (const [i, actual] of [
    "模拟练习 · 允许 10:00 开始的新申请。",
    "模拟练习 · 拒绝零时长，原预约未变。",
  ].entries()) {
    await page
      .locator(".build-cases button")
      .nth(i + 1)
      .click()
    await enterResult(page, actual, "演示日志 " + (i + 3))
    await button(page, "保存实测记录").click()
  }
  await button(page, "确认本批验收").click()
  await expect(button(page, "撤回本批确认")).toBeVisible()
}

/** Keep real persisted work on the shelf while a separate review runs. */
export async function includeLocalBuild(page: Page) {
  await section(page, "实施指导")
  await startBuild(page)
  await acceptPlan(page)
  await finishBatch(page)
  await firstFailure(page)
  await page.reload()
  await expect(observation(page)).toContainText("演示日志 1")
  await section(page, "方案评审")
}
