import { expect, type Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { PDFDocument } from "pdf-lib"
import { button } from "./planner"

async function section(page: Page, name: string) {
  const tab = page
    .getByRole("navigation", { name: "技术方案章节" })
    .getByRole("button", { name: new RegExp("^" + name) })
  await tab.click()
  await expect(tab).toHaveAttribute("aria-current", "step")
}

// Build the sample through the student controls. Never read a personal browser
// profile or inject a pre-approved design directly into the local database.
export async function minuteExample(page: Page) {
  await page.getByLabel("暂定题目", { exact: true }).fill("自习区预约冲突的分钟级边界检验")
  await page.getByLabel("使用对象与场景").fill("在学校阅览室预约三个相邻座位的学生")
  await page
    .getByLabel("我的改法", { exact: true })
    .fill(
      "先用整点判断，再按分钟比较。只把下一位的预约从 10:00 提前到 9:59，核对同座和换座的结果。",
    )
  await section(page, "测试用例")
  await button(page, "添加用例").click()
  const test = page.locator(".cs-row").last()
  await test.getByLabel("用例类型").selectOption("edge")
  await test.getByLabel("输入与前置条件").fill("A 座已有 9:00–10:00，申请 A 座 9:59–11:00")
  await test.getByLabel("预期结果").fill("重叠 1 分钟，应拒绝。只换成空闲的 B 座，应允许。")
  await section(page, "首周任务")
  await page
    .getByLabel("AI 使用说明")
    .fill("演示方案，使用 AI 辅助整理规则和测试输入。尚未开展真实实验。")
}

export async function exportDesign(page: Page) {
  await section(page, "预览与导出")
  return exportDocument(page)
}

export async function exportDocument(page: Page, minPages = 2) {
  const confirm = page.locator(".cs-preview input")
  const print = button(page, "打印或存为 PDF")
  await expect(print).toBeDisabled()
  await confirm.check()
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "下载 Markdown").click(),
  ])
  const md = await readFile(await download.path(), "utf8")
  // Headless Chrome opens no print dialog. Reapply the app's own print flag
  // only for the native beforeprint / afterprint interval of page.pdf().
  await page.evaluate(() => {
    window.print = () => {
      const view = document.querySelector<HTMLElement>(".cs-preview[data-print]")
      if (!view) throw Error("没有切换到打印稿")
      document.documentElement.dataset.printRequested = "true"
      window.addEventListener(
        "beforeprint",
        () => {
          view.dataset.print = "true"
        },
        { once: true },
      )
      window.addEventListener(
        "afterprint",
        () => {
          delete view.dataset.print
        },
        { once: true },
      )
    }
  })
  await print.click()
  await expect(page.locator("html")).toHaveAttribute("data-print-requested", "true")
  await page.evaluate(() => document.fonts.ready)
  const pdf = await page.pdf({
    format: "A4",
    margin: { top: "15mm", right: "17mm", bottom: "15mm", left: "17mm" },
    printBackground: true,
    tagged: true,
    outline: true,
  })
  await expect(page.locator(".cs-preview[data-print]")).toHaveCount(0)
  const doc = await PDFDocument.load(pdf)
  expect(doc.getPageCount()).toBeGreaterThanOrEqual(minPages)
  return { pdf, md }
}
