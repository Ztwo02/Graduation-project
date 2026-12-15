import { expect, test } from "@playwright/test"

test.use({ hasTouch: true })

test("窄屏触摸能切展画、打开导航、筛选，长关键词仍可清除", async ({ page }, info) => {
  const width = info.project.name === "mobile" ? 320 : 560
  await page.setViewportSize({ width, height: 670 })
  const assertFits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
  await page.goto("/")
  await expect(page.locator('[data-work="pear"] button')).toBeEnabled()
  for (const title of ["镜头流转", "镜头里的目的地", "本草新妆", "湘博寻宝记"]) {
    await page.getByRole("button", { name: "下一件" }).tap()
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible()
    await assertFits()
    const row = page.locator(".hero-tools")
    expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
  await page.getByRole("button", { name: "打开导航" }).tap()
  await page.getByRole("link", { name: "行业探索", exact: true }).first().tap()
  await expect(page).toHaveURL(/industries/)
  await assertFits()
  await page.getByRole("button", { name: "零售电商" }).tap()
  await expect(page.locator("[data-work]")).toHaveCount(12)
  await page.getByRole("button", { name: "搜索作品" }).tap()
  const field = page.getByRole("searchbox")
  await field.fill("t".repeat(80))
  await field.press("Enter")
  await expect(page.getByRole("heading", { name: "没有找到匹配的作品" })).toBeVisible()
  await assertFits()
  await page.getByRole("button", { name: "清空筛选" }).tap()
  await expect(page.locator("[data-work]")).toHaveCount(36)
  await page.getByRole("button", { name: "筛选", exact: true }).tap()
  await page.getByRole("button", { name: "作者自述" }).tap()
  await page.getByRole("button", { name: "查看 11 件作品" }).tap()
  await expect(page.locator("[data-work]")).toHaveCount(11)
  await assertFits()
})
test("四件精选展画保留相同高度和题字，作者来源标记保持完整", async ({ page }, info) => {
  await page.setViewportSize({ width: info.project.name === "mobile" ? 320 : 390, height: 844 })
  await page.goto("/")
  await expect(page.locator('[data-work="pear"] button')).toBeEnabled()
  await page.evaluate(() => document.fonts.ready)
  const hero = page.locator(".stage-inner")
  const height = await hero.evaluate((el) => el.clientHeight)
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "下一件" }).tap()
    expect.soft(await hero.evaluate((el) => el.clientHeight)).toBe(height)
    expect
      .soft(await hero.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily))
      .toContain("Exhibit")
    if (i === 0)
      expect
        .soft(await hero.locator(".stage-meta").evaluate((el) => el.clientHeight))
        .toBeLessThan(30)
  }
})
