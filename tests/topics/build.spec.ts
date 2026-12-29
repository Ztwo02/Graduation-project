import { expect, test } from "@playwright/test"
import lessons from "../../content/implementations.json"
import { button } from "../helpers/planner"
import { field, requests } from "../helpers/assessment"
import { build, finishBatch, seedBuild, startBuild } from "../helpers/build"

for (const [i, [id, lesson]] of Object.entries(lessons).entries()) {
  const width = [320, 390, 840, 1440][i % 4]
  test.describe("实施指导 · " + id, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: width < 900, isMobile: width < 900 })
    test("全案表、接口、模块和空白实测 · " + width, async ({ page }) => {
      const calls = requests(page)
      const errors: string[] = []
      page.on("pageerror", (e) => errors.push(e.message))
      await seedBuild(page, id)
      await expect(page.locator(".build-map dt")).toHaveCount(lesson.tables.length)
      await startBuild(page)
      await expect(field(page, "表名")).toHaveValue(lesson.tables[0].name)
      await expect(build(page)).toContainText(lesson.check)
      await page.getByText("查看全案 SQLite 建表语句").click()
      for (const t of lesson.tables)
        await expect(page.getByLabel("SQLite 建表语句", { exact: true })).toContainText(
          'CREATE TABLE "' + t.name + '"',
        )
      await page.getByText("试插虚构数据", { exact: true }).click()
      const sample = page.getByLabel("试插和回查语句")
      for (const t of lesson.tables)
        await expect(sample).toContainText('INSERT INTO "' + t.name + '"')
      await expect(build(page)).toContainText(
        "各表应共写入 " + lesson.tables.reduce((n, t) => n + t.rows.length, 0) + " 行",
      )
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true)
      await button(page, "确认全部表结构").click()
      const options = page.getByRole("group", { name: "选择接口" }).getByRole("button")
      await expect(options).toHaveCount(lesson.operations.length)
      for (const [j, op] of lesson.operations.entries()) {
        await options.nth(j).click()
        await expect(page.locator(".build-source").first()).toContainText(op.feature)
        for (const fieldName of ["函数名", "输入参数与单位", "正常返回", "异常处理与副作用"])
          await expect(field(page, fieldName)).not.toHaveValue("")
      }
      await button(page, "确认全部接口").click()
      await expect(page.locator(".build-job").first()).toContainText(lesson.operations[0].action)
      await expect(page.locator(".build-job input:checked")).toHaveCount(0)
      await finishBatch(page)
      await expect(page.locator(".build-cases button").first()).toBeVisible()
      await expect(field(page, "实际结果")).toHaveValue("")
      await expect(field(page, "证据位置")).toHaveValue("")
      await expect(page.getByRole("radio", { checked: true })).toHaveCount(0)
      await expect(button(page, "确认本批验收")).toBeDisabled()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true)
      expect(errors).toEqual([])
      expect(calls).toEqual([])
    })
  })
}
