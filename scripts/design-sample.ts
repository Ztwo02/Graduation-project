/** Generate the public demonstration from a fresh browser on the local server. */
import { chromium, expect } from "@playwright/test"
import { existsSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { button } from "../tests/helpers/planner"
import { exportDesign, minuteExample } from "../tests/helpers/design-document"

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
    await minuteExample(page)
    const { md, pdf } = await exportDesign(page)
    expect(md).toContain("重叠 1 分钟")
    expect(md).toContain("尚未开展真实实验")
    await mkdir("output/design", { recursive: true })
    const prefix = "output/design/study-room-01"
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
