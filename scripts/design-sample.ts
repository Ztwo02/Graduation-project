/** Generate the public demonstration from a fresh browser on the local server. */
import { chromium, expect, type Page } from "@playwright/test"
import { existsSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { button } from "../tests/helpers/planner"
import {
  acceptPlan,
  finishBatch,
  firstFailure,
  fixAndRetest,
  finishExamples,
  startBuild,
} from "../tests/helpers/build"
import { field, section } from "../tests/helpers/assessment"
import { exportDesign, exportDocument, minuteExample } from "../tests/helpers/design-document"

async function sampleBuild(page: Page) {
  // Use a fixed practice schedule. The generated sheet must distinguish
  // fictional examples from evidence collected in a student's own program.
  await field(page, "暂定题目").fill("自习区预约冲突的分钟级边界检验（模拟练习）")
  await section(page, "方案评审")
  await page.locator(".cs-next").getByRole("button", { name: "实施指导" }).click()
  await startBuild(page)
  await acceptPlan(page)
  await finishBatch(page)
  await page.clock.setFixedTime(new Date("2026-12-18T10:10:00+08:00"))
  await firstFailure(page)
  await page.clock.setFixedTime(new Date("2026-12-18T11:20:00+08:00"))
  await fixAndRetest(page)
  await page.clock.setFixedTime(new Date("2026-12-18T11:35:00+08:00"))
  await finishExamples(page)
  await button(page, "导出实施单").click()
  await expect(page.locator(".build-share input:checked")).toHaveCount(0)
  for (const name of ["数据表", "接口", "开发批次"])
    await page.getByRole("group", { name, exact: true }).getByRole("checkbox").first().check()
  // Share the failed run and its retest. Only one proof location is public.
  const choices = page.locator(".build-option")
  await choices.nth(3).locator("input").first().check()
  await choices.nth(2).locator("input").first().check()
  await choices.nth(2).locator("input").last().check()
  const sample = await exportDocument(page)
  for (const term of [
    "模拟练习",
    "初测 · 未通过",
    "复测 · 通过",
    "本人已确认",
    "演示日志 2",
    "bookings",
    "返工",
  ])
    expect(sample.md).toContain(term)
  expect(sample.md).not.toMatch(/演示日志 [134]|实测记录 3|第 2 批开发/)
  return sample
}

async function sampleDesign(page: Page) {
  await minuteExample(page)
  const sample = await exportDesign(page)
  expect(sample.md).toContain("重叠 1 分钟")
  expect(sample.md).toContain("尚未开展真实实验")
  return sample
}

async function run() {
  const port = Number(process.env.DESIGN_PORT || 3338)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("DESIGN_PORT 需要本机端口号")
  const baseURL = "http://127.0.0.1:" + port
  const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  const executablePath = process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined)
  const browser = await chromium.launch({ executablePath })
  try {
    const page = await browser.newPage({
      baseURL,
      locale: "zh-CN",
      timezoneId: "Asia/Shanghai",
      reducedMotion: "reduce",
      viewport: { width: 1440, height: 900 },
    })
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url())
      return url.origin === baseURL && !url.pathname.startsWith("/api/coach")
        ? route.continue()
        : route.abort()
    })
    await page.goto("/desk?tab=cs&direction=study-room-01")
    await expect(page.locator(".cs-reader")).toHaveAttribute("data-cs-route", "study-room-01")
    await button(page, "用这个方向设计").click()
    const build = process.argv.includes("--build")
    const { md, pdf } = build ? await sampleBuild(page) : await sampleDesign(page)
    await mkdir("output/design", { recursive: true })
    const prefix = "output/design/study-room-01" + (build ? "-build" : "")
    await writeFile(prefix + ".md", md)
    await writeFile(prefix + ".pdf", pdf)
    console.log("已保存示例", prefix + ".md", prefix + ".pdf")
  } finally {
    await browser.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
