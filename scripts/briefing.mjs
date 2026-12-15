/** Print the editable, local HTML brief with its on-disk screenshots and fonts. */
import { chromium } from "@playwright/test"
import { PDFDocument } from "pdf-lib"
import { existsSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
const executablePath = process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage({ locale: "zh-CN", offline: true })
  await page.emulateMedia({ media: "print" })
  await page.goto(pathToFileURL(resolve("docs/product-brief.html")).href)
  const checks = await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (img) => img.decode()))
    return Array.from(document.querySelectorAll("section"), (sheet, i) => {
      const grid = sheet.getBoundingClientRect()
      const end = sheet.querySelector("footer").getBoundingClientRect()
      const main = sheet.querySelector("main").getBoundingClientRect()
      return {
        page: i + 1,
        free: Math.floor(end.top - main.bottom),
        margin: Math.round(grid.bottom - end.bottom),
        overflow: sheet.scrollWidth - sheet.clientWidth,
        links: sheet.querySelectorAll("a[href^='https:']").length,
      }
    })
  })
  console.table(checks)
  if (checks.length !== 6 || checks.some((c) => c.margin < 32 || c.overflow > 1 || c.free < -1))
    throw Error("请压缩内容或调整分页")
  const bytes = await page.pdf({
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
    outline: true,
  })
  const pdf = await PDFDocument.load(bytes)
  if (pdf.getPageCount() !== 6) throw Error("方案页数不符")
  await mkdir("output/pdf", { recursive: true })
  await writeFile("output/pdf/product-plan.pdf", bytes)
} finally {
  await browser.close()
}
