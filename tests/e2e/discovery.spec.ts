import { expect, test } from "@playwright/test"

test("单人和四周筛选可叠加专业、分享及撤销", async ({ page }, info) => {
  await page.goto("/")
  const results = page.locator("[data-work]")
  await expect(page.locator('[data-work="pear"] button')).toBeEnabled()
  if (info.project.name === "desktop") {
    const quick = page.getByRole("button", { name: "四周零预算", exact: true })
    await quick.click()
    await expect(results).toHaveCount(11)
    await expect(quick).toHaveAttribute("aria-pressed", "true")
    await quick.click()
    await expect(results).toHaveCount(27)
  }
  await page.getByRole("button", { name: "筛选", exact: true }).click()
  const panel = page.getByRole("dialog")
  await panel.getByRole("button", { name: "单人零预算" }).click()
  await expect(panel.getByRole("button", { name: "查看 17 件作品" })).toBeVisible()
  await panel.getByRole("button", { name: "四周零预算" }).click()
  await panel.getByRole("button", { name: "查看 11 件作品" }).click()
  await page.getByRole("button", { name: "设计与创意", exact: true }).click()
  await expect(results).toHaveCount(3)
  await expect(page).toHaveURL(/plan=month/)
  await page.reload()
  await expect(results).toHaveCount(3)
  await expect(page.locator('[data-work="coffee"]')).toContainText("小屏咖啡菜单")
  await page.getByRole("button", { name: "移除筛选 四周零预算" }).click()
  await expect(results).toHaveCount(9)
  await page.goBack()
  await expect(results).toHaveCount(3)
})

test("行业对照可切换三种阅读视角，保留已有个人比较清单", async ({ page }) => {
  await page.goto("/works/pear")
  await page.getByRole("button", { name: "加入对比" }).click()
  await page.goto("/industries?industry=retail")
  await expect(page.locator("[data-work] button").first()).toBeEnabled()
  const region = page.getByRole("region", { name: "跨专业选题对照" })
  for (const [industry, id] of [
    ["文旅文博", "weave"],
    ["教育校园", "campus-print"],
    ["零售电商", "coffee"],
  ]) {
    await page.getByRole("button", { name: industry, exact: true }).click()
    const rows = region.getByRole("link")
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toHaveAttribute("href", "/works/" + id + "#direction")
    await expect(region.getByRole("button", { name: "研究问题" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    const initial = await rows.first().textContent()
    await region.getByRole("button", { name: "第一周" }).click()
    await expect(rows.first()).not.toHaveText(initial!)
    await region.getByRole("button", { name: "怎么验证" }).click()
    await expect(region.getByRole("button", { name: "怎么验证" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
  }
  await expect(region).toContainText("需几次心算")
  await region.getByRole("link").first().click()
  await expect(page).toHaveURL(/works\/coffee#direction/)
  await expect(page.locator("#direction")).toBeInViewport()
  await page.goto("/desk?tab=compare")
  await expect(page.locator("[data-compare]")).toHaveCount(1)
  await expect(page.locator("[data-compare]")).toHaveAttribute("data-compare", "pear-01")
})
