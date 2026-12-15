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
