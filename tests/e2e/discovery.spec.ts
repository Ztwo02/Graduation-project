import { expect, test } from "@playwright/test"

test("单人和四周筛选可叠加专业、分享及撤销", async ({ page }, info) => {
  await page.goto("/")
  const results = page.locator("[data-work]")
  await expect(page.locator('[data-work="pear"] button')).toBeEnabled()
  if (info.project.name === "desktop") {
    const quick = page.getByRole("button", { name: "四周零预算", exact: true })
    await quick.click()
    await expect(results).toHaveCount(30)
    await expect(quick).toHaveAttribute("aria-pressed", "true")
    await quick.click()
    await expect(results).toHaveCount(36)
  }
  await page.getByRole("button", { name: "筛选", exact: true }).click()
  const panel = page.getByRole("dialog")
  await panel.getByRole("button", { name: "单人零预算" }).click()
  await expect(panel.getByRole("button", { name: "查看 35 件作品" })).toBeVisible()
  await panel.getByRole("button", { name: "四周零预算" }).click()
  await panel.getByRole("button", { name: "查看 30 件作品" }).click()
  await page.getByRole("button", { name: "设计与创意", exact: true }).click()
  await expect(results).toHaveCount(9)
  await expect(page).toHaveURL(/plan=month/)
  await page.reload()
  await expect(results).toHaveCount(9)
  await expect(page.locator('[data-work="coffee"]')).toContainText("小屏咖啡菜单")
  await page.getByRole("button", { name: "移除筛选 四周零预算" }).click()
  await expect(results).toHaveCount(12)
  await page.goBack()
  await expect(results).toHaveCount(9)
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
    await expect(rows.first()).toHaveAttribute(
      "href",
      "/works/" + id + "?direction=" + id + "-01#direction",
    )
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
  await expect(page).toHaveURL(/works\/coffee\?direction=coffee-01#direction/)
  await expect(page.locator("#direction")).toBeInViewport()
  await page.goto("/desk?tab=compare")
  await expect(page.locator("[data-compare]")).toHaveCount(1)
  await expect(page.locator("[data-compare]")).toHaveAttribute("data-compare", "pear-01")
})

test("作品展筛选直达本机确认表，关键词与来源不应自动带入", async ({ page }) => {
  const calls: string[] = []
  page.on("request", (rq) => {
    if (rq.url().includes("/api/coach")) calls.push(rq.url())
  })
  await page.goto("/?plan=month&field=design&industry=retail&source=university&q=咖啡#exhibits")
  await expect(page.locator('[data-work="coffee"] button')).toBeEnabled()
  await expect(page.getByRole("button", { name: /筛选\s*3\s*项条件已启用/ })).toBeVisible()
  const trigger = page.getByRole("button", { name: "带入选题助手" })
  await trigger.focus()
  await page.keyboard.press("Enter")
  const dialog = page.getByRole("dialog", { name: "AI 选题助手" })
  await expect(dialog.getByLabel("专业方向")).toHaveValue("design")
  await expect(dialog.getByLabel("所在行业")).toHaveValue("retail")
  await expect(dialog.getByLabel("可用周数")).toHaveValue("4")
  await expect(dialog.getByLabel("预算上限（元）")).toHaveValue("0")
  await expect(dialog.getByLabel("技能、兴趣或想做的成果")).toHaveValue("")
  await expect(dialog.locator(".exclude input:checked")).toHaveCount(4)
  await expect(dialog).toContainText("关键词和来源")
  await expect(dialog.locator("[data-choice]")).toHaveCount(0)
  await dialog.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(dialog.locator("[data-choice]")).toHaveCount(2)
  await expect(dialog.locator("[data-choice]").first()).toHaveAttribute("data-choice", "coffee-01")
  await expect(dialog.locator("[data-choice]").last()).toHaveAttribute("data-choice", "meal-01")
  await page.keyboard.press("Escape")
  await expect(trigger).toBeFocused()
  expect(calls).toEqual([])
})
