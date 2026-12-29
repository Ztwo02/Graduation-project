import { test, expect } from "@playwright/test"
import { audit } from "../helpers/accessibility"
import { button, workbench } from "../helpers/planner"
import {
  box,
  expected,
  field,
  firstInput,
  history,
  requests,
  review,
  section,
  seedReview,
  selectCase,
  testInput,
} from "../helpers/assessment"
import { exportDesign } from "../helpers/design-document"

test("本机意见先解释原因，再编辑采纳、核对新增测试、复查与逐条撤回", async ({ page }) => {
  test.setTimeout(85000)
  const calls = requests(page)
  await seedReview(page)
  const entries = page.locator(".assessment-entry")
  await expect(entries).toHaveCount(2)
  for (const label of ["先改", "我的改法", "为什么", "怎么改", "怎么验证", "提前到 9:59"])
    await expect(entries.first()).toContainText(label)
  await audit(page, "评审首个问题和对照办法")
  const preview = button(page, "预览改法")
  await preview.focus()
  await page.keyboard.press("Enter")
  const draft = field(page, "修改稿")
  await expect(draft).toHaveValue(/提前到 9:59/)
  await draft.fill("未采纳的尝试")
  await button(page, "取消修改").press("Enter")
  await expect(preview).toBeFocused()
  await preview.click()
  await expect(draft).not.toHaveValue("未采纳的尝试")
  await draft.fill("  ")
  await expect(button(page, "采纳这处修改")).toBeDisabled()
  const revision = "同一座位只改一分钟，分别核对相邻和重叠。"
  await draft.fill(revision)
  await button(page, "采纳这处修改").click()
  await expect(entries).toHaveCount(1)
  await expect(entries).toContainText("与乙冲突")
  await preview.click()
  await audit(page, "对照修改稿与原有预约规则")
  const input = field(page, "新用例的输入")
  const original = await input.inputValue()
  await input.fill("")
  await expect(button(page, "采纳这处修改")).toBeDisabled()
  await input.fill(original)
  await field(page, "新用例的预期").fill("甲取消，保留乙，拒绝重叠的申请。")
  await button(page, "采纳这处修改").click()
  await expect(entries).toHaveCount(0)
  await button(page, "本机复查").click()
  await expect(review(page)).toContainText("2 项不再提示，仍有 0 项，新增 0 项")
  await expect(review(page)).toContainText("实际测试")
  await history(page).click()
  await expect(page.locator(".assessment-history li")).toHaveCount(2)
  await audit(page, "逐条查看采纳时的内容")
  await page.reload()
  await history(page).click()
  await button(page, "撤回这次修改").first().click()
  await expect(review(page)).toContainText("已撤回")
  await button(page, "本机复查").click()
  await expect(review(page)).toContainText("新增 1 项")
  const { md } = await exportDesign(page)
  expect(md).toContain(revision)
  expect(md).not.toContain("未采纳的尝试")
  expect(md).not.toContain("甲取消，保留乙")
  expect(md).not.toContain("技术评审记录")
  expect(calls).toEqual([])
})

test("断开模型后可先预演逐项核对。不带导师问题、使用说明、已完成任务或未选段落", async ({
  page,
}) => {
  const calls = requests(page)
  await seedReview(page, true)
  await section(page, "首周任务")
  await page.getByLabel("我已完成任务 1").check()
  await section(page, "方案评审")
  await selectCase(page)
  await expect(review(page)).toContainText("当前未连接 AI")
  await expect(button(page, "确认发送一次")).toHaveCount(0)
  await page.locator(".assessment-raw summary").click()
  expect(JSON.parse(await page.locator(".assessment-raw pre").innerText())).toEqual({
    focus: "测试覆盖",
    fields: { [testInput]: firstInput, [expected]: "输出正常" },
  })
  await expect(review(page)).not.toContainText(/私人改法|不发送的私人记录|私人说明/)
  await audit(page, "本机演练实际发送内容")
  await button(page, "返回调整范围").click()
  const toggle = box(page, "选择整节测试用例")
  expect(await toggle.evaluate((el) => (el as HTMLInputElement).indeterminate)).toBe(true)
  await toggle.check()
  await expect(review(page)).toContainText("已选 16 个字段")
  await page.getByRole("button", { name: /逐项选择\s*首周任务/ }).click()
  await expect(review(page)).not.toContainText("任务1·具体操作")
  await expect(review(page)).toContainText("任务2·具体操作")
  await expect(review(page)).not.toContainText(/私人改法|不发送的私人记录|私人说明/)
  await button(page, "清空选择").click()
  await expect(button(page, "核对所选内容")).toBeDisabled()
  await button(page, "返回本机检查").click()
  await expect(review(page)).toBeFocused()
  await button(page, "AI 评审").click()
  await expect(review(page)).toContainText("已选 0 个字段")
  await audit(page, "评审栏目和分组复选框")
  expect(calls).toEqual([])
})

test("改写中的旧方案、过时预览和手工编辑后的历史不会覆盖另一页的新文字", async ({
  page,
  context,
}) => {
  await seedReview(page)
  await button(page, "预览改法").click()
  await field(page, "修改稿").fill("原先看到的意见")
  await button(page, "采纳这处修改").click()
  await expect(review(page)).toContainText("已更新")
  await button(page, "预览改法").click()
  await expect(field(page, "新用例的输入")).toBeVisible()
  await workbench(page)
  const other = await context.newPage()
  await other.goto(page.url())
  await section(other, "题目与技术")
  const value = "第二页决定改成预约相接时预留十分钟。"
  await field(other, "我的改法").fill(value)
  await expect(review(page)).toContainText("已在别处修改")
  await expect(button(page, "采纳这处修改")).toHaveCount(0)
  await history(page).click()
  await expect(review(page)).toContainText("无法直接撤回")
  await expect(button(page, "撤回这次修改")).toHaveCount(0)
  await button(page, "清除修改记录").click()
  await button(page, "保留记录").click()
  await expect(review(page)).toContainText("原先看到的意见")
  await button(page, "清除修改记录").click()
  await button(page, "确认清除修改记录").click()
  await expect(review(page)).toContainText("还没有已采纳的修改")
  const stored = await workbench(page)
  expect(JSON.stringify(stored)).not.toContain("原先看到的意见")
  expect(stored["designs-v1"]).toContain(value)
  await other.close()
})

test("自拟方案可搁置、恢复意见，并返回对应原字段。链接和超长段落不自动裁剪", async ({ page }) => {
  const calls = requests(page)
  await page.goto("/desk?tab=cs")
  await button(page, "自拟题目").click()
  await field(page, "暂定题目").fill("小组实验排期")
  await button(page, "创建技术方案").click()
  await section(page, "方案评审")
  await button(page, "暂不处理").click()
  await expect(review(page)).toContainText("暂不处理的 1 项")
  await button(page, "重新显示暂不处理的 1 项").click()
  await button(page, "去原处修改").click()
  await expect(field(page, "使用对象与场景")).toBeFocused()
  await field(page, "使用对象与场景").fill("导师联系样例 https://example.org")
  await section(page, "方案评审")
  await button(page, "本机复查").click()
  await expect(review(page)).toContainText("1 项不再提示")
  await expect(page.locator(".assessment-cleared")).toContainText("还不知道谁会用它")
  await button(page, "AI 评审").click()
  await box(page, "选择整节题目与技术").check()
  await expect(review(page)).toContainText("请取消选择或修改")
  await expect(button(page, "核对所选内容")).toBeDisabled()
  await section(page, "题目与技术")
  for (const name of ["使用对象与场景", "核心问题", "我的改法", "技术栈", "取舍理由"])
    await field(page, name).fill("小组实验".repeat(80))
  await section(page, "方案评审")
  await button(page, "AI 评审").click()
  await box(page, "选择整节题目与技术").check()
  await expect(review(page)).toContainText("不会自动截断")
  await expect(button(page, "核对所选内容")).toBeDisabled()
  await page.getByRole("button", { name: /逐项选择\s*题目与技术/ }).click()
  // Exercise the newly exposed choices, then tab back out of the editor.
  // The workbench links are above the fold while reviewing long fields.
  const disclosure = page.getByRole("button", { name: /逐项选择\s*题目与技术/ })
  await disclosure.press("Tab")
  await expect(box(page, "暂定题目")).toBeFocused()
  await audit(page, "极长的选段和完整说明")
  await page.locator(".cs-workspace").focus()
  await page.keyboard.press("Shift+Tab")
  for (const tab of ["brief", "compare"]) {
    const link = page.locator('.desk-nav a[href="/desk?tab=' + tab + '"]')
    await expect(link).toBeFocused()
    await expect
      .poll(() =>
        link.evaluate((el) => {
          const r = el.getBoundingClientRect(),
            top = document.querySelector("header")!.getBoundingClientRect().bottom
          return r.top >= top && r.bottom <= innerHeight
        }),
      )
      .toBe(true)
    await page.keyboard.press("Shift+Tab")
  }
  expect(calls).toEqual([])
})

test("采纳后跳过另一项时，快捷撤回不再出现，历史仍可撤回", async ({ page }) => {
  await seedReview(page)
  await button(page, "预览改法").click()
  await button(page, "采纳这处修改").click()
  await expect(button(page, "撤回")).toBeVisible()
  await button(page, "暂不处理").click()
  await expect(review(page)).toContainText("原文已保留")
  await expect(button(page, "撤回")).toHaveCount(0)
  await history(page).click()
  await button(page, "清除修改记录").click()
  await expect(button(page, "确认清除修改记录")).toHaveCSS("background-color", "rgb(165, 43, 33)")
  await audit(page, "清除历史的影响说明和最终确认")
  await button(page, "保留记录").click()
  await button(page, "撤回这次修改").click()
  await expect(review(page)).toContainText("已撤回")
})
