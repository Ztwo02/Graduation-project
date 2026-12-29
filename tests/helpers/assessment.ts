import { expect, type Page } from "@playwright/test"
import { button, workbench } from "./planner"
import { audit } from "./accessibility"
import { exportDesign } from "./design-document"
import { serviceNames, type Service } from "../../web/lib/services"

export const testInput = "用例1·输入与前置条件"
export const expected = "用例1·预期结果"
export const firstInput = "A 座已有 9:00–10:00，申请 9:30–10:30"
export const box = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true })
export const review = (page: Page) => page.getByRole("region", { name: "技术方案评审" })
export const history = (page: Page) => review(page).getByRole("button", { name: /^修改记录/ })
export const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true })
export async function section(page: Page, name: string) {
  const link = page
    .getByRole("navigation", { name: "技术方案章节" })
    .getByRole("button", { name: new RegExp("^" + name) })
  await link.click()
  await expect(link).toHaveAttribute("aria-current", "step")
  await expect(page.locator(".cs-edit-body > h3")).toHaveText(name)
}

export async function seedReview(page: Page, customize = false) {
  await page.goto("/desk?tab=cs&direction=study-room-01")
  await button(page, "用这个方向设计").click()
  await expect(field(page, "暂定题目")).toBeVisible()
  if (customize) {
    await field(page, "我的改法").fill("私人改法不发送")
    await section(page, "首周任务")
    await field(page, "想请导师确认").fill("不发送的私人记录")
    await field(page, "AI 使用说明").fill("私人说明")
    await section(page, "测试用例")
    await field(page, "预期结果").first().fill("输出正常")
  }
  await section(page, "方案评审")
  await expect(review(page)).toBeVisible()
}
export async function selectCase(page: Page) {
  await button(page, "AI 评审").click()
  await expect(review(page).getByRole("checkbox", { checked: true })).toHaveCount(0)
  await page.getByLabel("评审重点").selectOption("测试覆盖")
  await page.getByRole("button", { name: /逐项选择\s*测试用例/ }).click()
  for (const label of [testInput, expected]) await box(page, label).check()
  await button(page, "核对所选内容").click()
  await expect(page.locator(".assessment-preview dt")).toHaveText([testInput, expected])
}
export async function allowOnce(page: Page) {
  const buttonSend = button(page, "确认发送一次")
  await expect(buttonSend).toBeDisabled()
  const boxes = page.locator(".assessment-permit input")
  await expect(boxes).toHaveCount(2)
  for (const box of await boxes.all()) await expect(box).not.toBeChecked()
  await boxes.nth(0).check()
  await expect(buttonSend).toBeDisabled()
  await boxes.nth(1).check()
  await expect(buttonSend).toBeEnabled()
}
export function requests(page: Page) {
  const calls: string[] = []
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/coach") calls.push(r.postData() ?? "unexpected")
  })
  return calls
}
export async function exerciseReview(
  page: Page,
  service: Service,
  prepare: (page: Page) => Promise<void>,
) {
  const calls = requests(page)
  const name = serviceNames[service]
  await seedReview(page, true)
  await prepare(page)
  await selectCase(page)
  await expect(review(page)).not.toContainText("私人")
  await expect(review(page)).toContainText(name)
  const turn = { focus: "测试覆盖", fields: { [testInput]: firstInput, [expected]: "输出正常" } }
  await page.locator(".assessment-raw summary").click()
  expect(JSON.parse(await page.locator(".assessment-raw pre").innerText())).toEqual(turn)
  await allowOnce(page)
  await button(page, "返回调整范围").click()
  await button(page, "核对所选内容").click()
  await allowOnce(page)
  await audit(page, "仅一次逐项核对与许可")
  expect(calls).toEqual([])
  await button(page, "确认发送一次").click()
  const notes = page.locator(".assessment-entry")
  await expect(notes).toHaveCount(2, { timeout: 13000 })
  expect(calls).toHaveLength(1)
  expect(JSON.parse(calls[0])).toEqual({
    mode: "design",
    service,
    permitted: true,
    consent: true,
    turn,
  })
  await expect(notes.first()).toContainText("没有说明预约重叠时该返回什么")
  await expect(notes.first()).toContainText("输出正常")
  await expect(notes.first()).toContainText("怎么验证")
  await audit(page, "有原文依据的两条技术意见")
  const before = await workbench(page)
  expect(before["implementations-v1"]).toContain("演示日志 1")
  expect(before["designs-v1"]).toContain("输出正常")
  expect(before["designs-v1"]).not.toContain("应拒绝这次预约")
  expect(before["design-reviews-v1"]).toContain(service)
  expect(before["design-reviews-v1"]).not.toContain("输出正常")
  await button(page, "预览改法").click()
  const edit = field(page, "修改稿")
  await expect(edit).toHaveValue(/应拒绝这次预约/)
  const replacement = "学生改写，拒绝重叠预约并返回原编号，不改原预约。"
  await edit.fill(replacement)
  await button(page, "采纳这处修改").click()
  await expect(notes).toHaveCount(1)
  await expect(notes).toContainText("原预约的状态不明确")
  await button(page, "重新评审").click()
  await expect(review(page)).toContainText("已选 2 个字段")
  await button(page, "核对所选内容").click()
  await expect(review(page)).toContainText(replacement)
  await allowOnce(page)
  expect(calls).toHaveLength(1)
  await button(page, "确认发送一次").click()
  await expect(review(page)).toContainText("模型未对所选文字提出修改")
  expect(calls).toHaveLength(2)
  expect(JSON.parse(calls[1]).turn.fields).toEqual({
    [testInput]: firstInput,
    [expected]: replacement,
  })
  await button(page, "清除本轮建议与选择").click()
  await expect(review(page)).toContainText("已选 0 个字段")
  await page.reload()
  await history(page).click()
  await expect(review(page)).toContainText(name + " 建议")
  await expect(review(page)).toContainText(replacement)
  await expect(review(page)).toContainText("输出正常")
  const stored = JSON.stringify(await workbench(page))
  expect(stored).not.toContain("原预约的状态不明确")
  expect(stored).not.toContain("应拒绝这次预约")
  const { md } = await exportDesign(page)
  expect(md).not.toContain("演示日志 1")
  expect(md).not.toContain("两条重叠预约")
  expect(md).toContain("曾收到" + name)
  expect(md).toContain(replacement)
  expect(md).not.toContain("输出正常")
  expect(md).not.toContain("原预约的状态不明确")
  await section(page, "方案评审")
  await history(page).click()
  await button(page, "撤回这次修改").click()
  await expect(review(page)).toContainText("已撤回")
  await section(page, "测试用例")
  await expect(field(page, "预期结果").first()).toHaveValue("输出正常")
  await section(page, "预览与导出")
  await expect(page.locator(".cs-document")).toContainText("曾收到" + name)
  expect(calls).toHaveLength(2)
}
