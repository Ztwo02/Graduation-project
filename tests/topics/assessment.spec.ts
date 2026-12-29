import { expect, test } from "@playwright/test"
import probes from "../../content/design-probes.json"
import { button, workbench } from "../helpers/planner"
import { field, history, requests, review, section } from "../helpers/assessment"

for (const [index, [id, probe]] of Object.entries(probes).entries()) {
  const width = [320, 390, 840, 1440][index % 4]
  test.describe("技术评审 · " + id, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: width < 900, isMobile: width < 900 })
    test("核对原作品与反例，采纳测试计划后复查再撤回 · " + width, async ({ page }) => {
      const calls = requests(page)
      const errors: string[] = []
      page.on("pageerror", (e) => errors.push(e.message))
      await page.goto("/desk?tab=cs&direction=" + id)
      await button(page, "用这个方向设计").click()
      await expect(field(page, "暂定题目")).toHaveValue(probe.title)
      await section(page, "方案评审")
      const before = await workbench(page)
      const entries = page.locator(".assessment-entry")
      await expect(entries).toHaveCount(2)
      await expect(entries.first()).toContainText(probe.difference)
      await expect(entries.first()).toContainText(probe.compare)
      await button(page, "预览改法").click()
      await expect(field(page, "修改稿")).toHaveValue(probe.difference)
      await button(page, "采纳这处修改").click()
      await expect(entries).toHaveCount(1)
      for (const text of [probe.risk, probe.input, probe.expected, probe.check])
        await expect(entries).toContainText(text)
      await button(page, "预览改法").click()
      await expect(page.locator(".assessment-edit")).toContainText(probe.feature)
      await expect(field(page, "新用例的输入")).toHaveValue(probe.input)
      await expect(field(page, "新用例的预期")).toHaveValue(probe.expected)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true)
      await button(page, "采纳这处修改").click()
      await expect(entries).toHaveCount(0)
      await button(page, "本机复查").click()
      await expect(review(page)).toContainText("2 项不再提示")
      await history(page).click()
      await expect(page.locator(".assessment-history li")).toHaveCount(2)
      await button(page, "撤回这次修改").last().click()
      await expect(page.locator(".assessment-history li")).toHaveCount(1)
      await button(page, "撤回这次修改").click()
      await expect(page.locator(".assessment-history li")).toHaveCount(0)
      expect(JSON.parse((await workbench(page))["designs-v1"])).toEqual(
        JSON.parse(before["designs-v1"]),
      )
      expect(errors).toEqual([])
      expect(calls).toEqual([])
    })
  })
}
