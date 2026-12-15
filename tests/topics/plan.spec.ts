import { test, expect } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { localCatalog } from "../../web/lib/catalog"
import { published, resourceLabels } from "../../web/lib/model"
import { rehearsalFor } from "../../web/lib/rehearsals"
import { button, planURL, save } from "../helpers/planner"

const cases = published(localCatalog).directions.flatMap(
  (d) => d.studio?.choices.map((choice, index) => ({ d, choice, index })) ?? [],
)

// Visit each focus once at the minimum stated cost and duration. Rotate
// across widths so the workload grows in proportion to catalogue size.
for (const [i, { d, choice, index }] of cases.entries()) {
  const width = [320, 390, 840, 1440][i % 4]
  test.describe(d.id + " · " + choice.title, () => {
    test.use({
      viewport: { width, height: width < 600 ? 812 : 900 },
      hasTouch: width < 900,
      isMobile: width < 900,
    })
    test("试做、核对和第二周复查 · " + width, async ({ page }) => {
      const unexpected: string[] = []
      page.on("pageerror", (e) => unexpected.push(e.message))
      await page.route("**/api/coach", (route) => {
        unexpected.push("本机试做意外请求模型")
        return route.abort()
      })
      const trial = rehearsalFor(choice.title)
      if (!trial || !choice.proof || !choice.followUp) throw Error("缺少配套练习或完成标准")
      await page.goto(planURL + "&direction=" + d.id)
      await expect(page.locator(".plan-anchor")).toContainText(d.title)
      await page.getByLabel("可用周数").fill(String(d.weeks[0]))
      await page.getByLabel("预算上限").fill(String(d.cost))
      await page.getByLabel("团队人数").fill(String(d.teamSize))
      for (const r of d.resources)
        await page.locator(".plan-access").getByLabel(resourceLabels[r]).check()
      await button(page, "找适合我的方向").click()
      await expect(page.locator(".recommended-study h3")).toHaveText(d.title)
      await button(page, "用这个方向定题").click()
      await page.locator(".use-example button").nth(index).click()
      await page.locator(".focus-options label").nth(index).click()
      await save(page)
      const today = page.locator(".today")
      await expect(today).toContainText(choice.action)
      await expect(today).toContainText(choice.proof)
      await expect(page.locator(".schedule label")).toHaveCount(d.weeks[0])
      await expect(page.locator(".plan-handoff")).toContainText(choice.followUp.task)
      await page.getByText("先用示例试一次", { exact: true }).click()
      const rehearse = page.locator(".rehearsal")
      await expect(rehearse).toContainText(trial.scene)
      for (const label of [trial.alternative, trial.answer]) {
        await rehearse.getByRole("button", { name: label, exact: true }).click()
        await expect(rehearse.locator(".rehearsal-result")).toHaveAttribute(
          "data-correct",
          String(label === trial.answer),
        )
      }
      const done = page.getByLabel("完成第 1 周")
      await expect(done).not.toBeChecked()
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        button(page, "下载空白记录表 CSV").click(),
      ])
      expect(await readFile(await download.path(), "utf8")).toBe(
        "\uFEFF" + trial.columns.join(",") + "\r\n",
      )
      await done.check()
      await expect(today).toContainText(choice.followUp.task)
      await expect(today).toContainText(choice.followUp.proof)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true)
      expect(unexpected).toEqual([])
    })
  })
}
