import { expect, test, type Page } from "@playwright/test"
import { PDFDocument } from "pdf-lib"
import { readFile } from "node:fs/promises"

const original = "我原先只想研究家乡的一种水果。"
const text =
  "我学设计，想做咖啡菜单，四周，一个人，不花钱，不能访谈，不去现场，不用设备，没有企业数据。私密兴趣标记"
const open = async (page: Page) => {
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  const panel = page.getByRole("dialog", { name: "AI 选题助手" })
  await panel.getByRole("textbox", { name: "描述你的选题条件" }).fill(text)
  await panel.getByRole("button", { name: "发送条件" }).click()
  await panel.getByRole("button", { name: "确认条件，查看方向" }).click()
  const choice = panel.locator('[data-choice="coffee-01"]')
  await expect(choice).toHaveCount(1)
  return choice
}

test("本机新计划形成可重开的单页讨论单，不写入原话", async ({ page }) => {
  const requests: string[] = []
  page.on("request", (r) => requests.push(decodeURIComponent(r.url())))
  await page.goto("/")
  const choice = await open(page)
  await choice.getByRole("link", { name: "写讨论单" }).click()
  await expect(page).toHaveURL(/\/desk\?tab=brief&direction=coffee-01$/)
  const schedule = page.getByRole("textbox", { name: "时间与资源" })
  await expect(schedule).toHaveValue(/4 周.*单人.*零预算.*受访者.*企业数据.*首周/)
  const value = await schedule.inputValue()
  const preview = page.getByRole("region", { name: "本次选题计划" })
  await preview.getByRole("button", { name: /4 周建议安排/ }).click()
  await expect(preview.getByRole("listitem")).toHaveCount(3)
  await expect(preview.getByRole("listitem").last()).toContainText("第 4 周")
  await expect(page.getByRole("textbox", { name: "想请导师确认" })).toHaveValue(/两版手机菜单/)
  await expect(page.getByRole("textbox", { name: "我的不同之处" })).toHaveValue("")
  await page.reload()
  await expect(schedule).toHaveValue(value)
  const local = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("grad-compass")
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const record = await new Promise<unknown>((resolve, reject) => {
      const request = db.transaction("student").objectStore("student").get("workbench-v1")
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    db.close()
    return JSON.stringify([record, sessionStorage, localStorage])
  })
  expect(local).toContain("coffee-01")
  expect(local).not.toContain("私密兴趣标记")
  expect(requests.join(" ")).not.toContain("私密兴趣标记")
  expect(requests.filter((url) => url.includes("/api/coach"))).toHaveLength(0)
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "导出讨论单 PDF" }).click()
  const pdf = await PDFDocument.load(await readFile(await (await download).path()))
  expect(pdf.getPageCount()).toBe(1)
  expect(pdf.getTitle()).toContain("小屏咖啡菜单")
})
test("已有讨论单默认保留，学生可只更新计划、撤销并在刷新后继续", async ({ page }) => {
  await page.goto("/desk?tab=brief&direction=coffee-01")
  const schedule = page.getByRole("textbox", { name: "时间与资源" })
  const question = page.getByRole("textbox", { name: "想请导师确认" })
  await schedule.fill("原来的六周计划")
  await question.fill(original)
  await page.reload()
  await expect(question).toHaveValue(original)
  const choice = await open(page)
  await expect(choice).toContainText("已有草稿会保留")
  await choice.getByRole("link", { name: "写讨论单" }).click()
  const region = page.getByRole("region", { name: "本次选题计划" })
  await expect(region).toContainText("已保留原稿")
  await expect(schedule).toHaveValue("原来的六周计划")
  const apply = region.getByRole("button", { name: /仅更新/ })
  await apply.click()
  await expect(schedule).toHaveValue(/可用 4 周/)
  await expect(question).toHaveValue(original)
  await region.getByRole("button", { name: "撤销本次更新" }).click()
  await expect(schedule).toHaveValue("原来的六周计划")
  await apply.click()
  await page.reload()
  await expect(schedule).toHaveValue(/可用 4 周/)
  await expect(question).toHaveValue(original)
})
