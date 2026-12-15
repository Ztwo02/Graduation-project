import { expect, test } from "@playwright/test"
test("旧标签页遇到作品暂停时保留草稿，阻止导出和旧版本推荐", async ({ page }) => {
  let calls = 0
  await page.route("**/api/catalog", (route) => {
    calls++
    return route.fulfill({ json: { version: "b".repeat(64) } })
  })
  let downloads = 0
  page.on("download", () => {
    downloads++
  })
  await page.goto("/desk?tab=brief&direction=pear-01")
  const title = page.getByRole("textbox", { name: "暂定题目" })
  await title.fill("希望保留的选题")
  await page.getByRole("button", { name: "导出讨论单 PDF" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "作品库已更新" }).first()).toBeVisible()
  await expect(title).toHaveValue("希望保留的选题")
  expect(downloads).toBe(0)
  await page.goto("/")
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  await page.getByRole("button", { name: "手动选条件" }).click()
  await page.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "作品库已更新" }).first()).toBeVisible()
  await expect(page.locator("[data-choice]")).toHaveCount(0)
  expect(calls).toBeGreaterThanOrEqual(2)
  await page.unroute("**/api/catalog")
  await page.goto("/desk?tab=brief&direction=pear-01")
  await expect(title).toHaveValue("希望保留的选题")
})

test("生成 PDF 期间作品状态变化，交付文件前再次核对", async ({ page }) => {
  let checks = 0,
    downloads = 0
  page.on("download", () => {
    downloads++
  })
  await page.route("**/api/catalog", (route) =>
    ++checks === 1 ? route.continue() : route.fulfill({ json: { version: "b".repeat(64) } }),
  )
  await page.goto("/desk?tab=brief&direction=pear-01")
  const title = page.getByRole("textbox", { name: "暂定题目" })
  await title.fill("核对中的文字")
  await page.getByRole("button", { name: "导出讨论单 PDF" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "作品库已更新" }).first()).toBeVisible({
    timeout: 3500,
  })
  await expect(title).toHaveValue("核对中的文字")
  expect(downloads).toBe(0)
  expect(checks).toBeGreaterThanOrEqual(2)
})

test("精选末件撤下后刷新，计数、图像和作品名称仍一致", async ({ page }) => {
  await page.goto("/")
  const hero = page.getByRole("region", { name: "精选作品" })
  await hero.getByRole("button", { name: /第 4 件/ }).click()
  await expect(hero.locator(".progress span").first()).toHaveText("04")
  await page.route("**/api/catalog", (route) =>
    route.fulfill({ json: { version: "b".repeat(64) } }),
  )
  await page.route("**/*_rsc=*", async (route) => {
    if (new URL(route.request().url()).pathname !== "/") return route.continue()
    const response = await route.fetch()
    const body = (await response.text()).replaceAll('"feature":4', '"feature":null')
    await route.fulfill({ response, body })
  })
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  await page.getByRole("button", { name: "手动选条件" }).click()
  await page.getByRole("button", { name: "确认条件，查看方向" }).click()
  await page.getByRole("button", { name: "刷新作品库" }).click()
  await expect(hero.locator(".progress span").last()).toHaveText("03")
  await expect(hero.locator(".frame.selected")).toHaveCount(1, { timeout: 2000 })
  const index = Number(await hero.locator(".progress span").first().textContent())
  expect(index).toBeLessThanOrEqual(3)
  const title = await hero.getByRole("heading").innerText()
  await expect(
    hero.getByRole("button", { name: "第 " + index + " 件，" + title, exact: true }),
  ).toHaveAttribute("aria-pressed", "true")
})
