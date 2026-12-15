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
