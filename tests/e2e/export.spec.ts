import { test, expect, type Download } from "@playwright/test"
import { PDFDocument } from "pdf-lib"
import { readFile } from "node:fs/promises"
async function inspect(file: Download) {
  const path = await file.path()
  expect(file.suggestedFilename()).toMatch(/\.pdf$/)
  return PDFDocument.load(await readFile(path))
}
test("灵感清单与讨论单独立导出，编辑后保留中文字，讨论单只有一页", async ({ page }) => {
  const posted: string[] = []
  page.on("request", (req) => {
    if (req.method() === "POST" && !req.url().includes("_next")) posted.push(req.url())
  })
  await page.goto("/")
  for (const id of ["pear", "xiangbo", "exhibits", "camera", "reviews", "market"]) {
    await page
      .locator('[data-work="' + id + '"]')
      .getByRole("button", { name: /收藏/ })
      .click()
  }
  await page
    .getByRole("link", { name: /我的收藏/ })
    .first()
    .click()
  await page
    .locator("[data-saved]")
    .first()
    .getByRole("textbox")
    .fill("想学习这件作品怎样把地域文化拆成图形。")
  const list = page.waitForEvent("download")
  await page.getByRole("button", { name: /导出灵感清单/ }).click()
  const doc = await inspect(await list)
  expect(doc.getPageCount()).toBeGreaterThan(1)
  expect(doc.getTitle()).toContain("灵感清单")
  await page.locator("[data-saved]").first().getByRole("link", { name: "写讨论单" }).click()
  const field = page.getByRole("textbox", { name: "暂定题目" })
  await field.fill("待修改".repeat(20))
  await expect(page.getByText(/导出前请精简/).first()).toBeVisible()
  await expect(page.getByRole("button", { name: /导出讨论单/ })).toBeDisabled()
  await field.fill("我想讨论的水果包装设计")
  await page
    .getByRole("textbox", { name: /我的不同之处/ })
    .fill("选家乡的葡萄，比较单色和成组色块。")
  const brief = page.waitForEvent("download")
  await page.getByRole("button", { name: /导出讨论单/ }).click()
  const result = await inspect(await brief)
  expect(result.getPageCount()).toBe(1)
  expect(result.getTitle()).toContain("我想讨论的水果包装设计")
  expect(posted).toEqual([])
})
