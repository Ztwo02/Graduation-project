import { expect, test, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

async function audit(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready)
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze()
  const failures = violations.map((v) => ({
    id: v.id,
    count: v.nodes.length,
    sample: v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
  }))
  expect.soft(failures, label).toEqual([])
  expect
    .soft(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      label + " 页面横向溢出",
    )
    .toBe(true)
}
test("检查作品、行业、助手和工作台各状态的无障碍规则", async ({ page }) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const save = page.locator('[data-work="pear"] button')
  await expect(save).toBeEnabled()
  await audit(page, "作品展")
  await save.click()
  await page.getByRole("button", { name: "筛选", exact: true }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  await audit(page, "筛选作品")
  await page.keyboard.press("Escape")
  await page.goto("/works/pear")
  await expect(page.getByRole("button", { name: "加入对比" })).toBeEnabled()
  await audit(page, "作品详情")
  const paths = page.getByRole("group", { name: "选题方向" }).getByRole("button")
  await paths.last().click()
  await expect(page.locator('[data-direction="pear-02"]')).toBeVisible()
  await page.getByRole("textbox", { name: "我想怎么改" }).fill("研究同一品牌的三种口味。")
  await audit(page, "另一方向与个人想法")
  await paths.first().click()
  await expect(page.locator('[data-direction="pear-01"]')).toBeVisible()
  await page.getByRole("button", { name: "加入对比" }).click()
  await expect(page.getByRole("button", { name: "移出对比" })).toBeVisible()
  await page.getByRole("button", { name: "围绕这件作品选题" }).click()
  await expect(page.getByRole("dialog")).toBeVisible()
  await audit(page, "助手")
  await page.getByRole("button", { name: "手动选条件" }).click()
  await audit(page, "条件确认")
  await page.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(page.locator("[data-choice]").first()).toBeVisible()
  await audit(page, "推荐列表")
  await page.keyboard.press("Escape")
  for (const url of [
    "/industries",
    "/guide",
    "/desk?tab=saved",
    "/desk?tab=compare",
    "/desk?tab=brief&direction=pear-01",
  ]) {
    await page.goto(url)
    await expect(page.locator("main h1").first()).toBeVisible()
    if (url.startsWith("/desk"))
      await expect(page.locator("[data-saved],[data-compare],main textarea").first()).toBeVisible()
    await audit(page, url)
  }
  expect(errors).toEqual([])
})

test("资源筛选、缺口试算、行业对照与讨论单采纳均能使用辅助技术", async ({ page }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/?plan=month&field=design&industry=retail#exhibits")
  await expect(page.locator('[data-work="coffee"] button')).toBeEnabled()
  await audit(page, "四周零预算筛选")
  await page.getByRole("button", { name: "带入选题助手" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("可用周数").fill("1")
  const submit = dialog.getByRole("button", { name: "确认条件，查看方向" })
  await submit.click()
  const retry = dialog.getByRole("button", { name: "按 4 周试算" })
  await expect(retry).toBeVisible()
  await audit(page, "周期缺口")
  await retry.click()
  await submit.click()
  await dialog.locator('[data-choice="coffee-01"]').getByRole("link", { name: "写讨论单" }).click()
  await page.getByRole("button", { name: /4 周建议安排/ }).click()
  await audit(page, "已带入讨论单")
  await page.getByRole("textbox", { name: "时间与资源" }).fill("原先的安排")
  await page.goto("/works/coffee")
  await page.getByRole("button", { name: "围绕这件作品选题" }).click()
  await dialog.getByRole("button", { name: "单人零预算，试算四周" }).click()
  await submit.click()
  await dialog.locator('[data-choice="coffee-01"]').getByRole("link", { name: "写讨论单" }).click()
  await expect(page.getByRole("button", { name: /仅更新/ })).toBeVisible()
  await audit(page, "新旧计划对照")
  await page.goto("/industries?industry=retail")
  await page.getByRole("button", { name: "怎么验证" }).click()
  await audit(page, "专业验证对照")
})
