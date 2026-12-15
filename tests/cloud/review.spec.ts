import { test, expect } from "@playwright/test"
import { button, describeInterest, pick, save, workbench } from "../helpers/planner"

test("千问复盘可以只发送选题与困难，取消和切换记录后不继承授权", async ({ page }) => {
  const calls: string[] = []
  page.on("request", (r) => {
    if (r.url().includes("/api/coach")) calls.push(r.postData() ?? "")
  })
  await describeInterest(page, 1)
  await pick(page)
  await save(page)
  await page.locator("#trial-material").fill("不发送的私人记录")
  await button(page, "还不能判断").click()
  const open = button(page, "请 AI 帮我复查")
  await open.click()
  await expect(page.locator(".review-coach")).toContainText("阿里云百炼北京区")
  await page.getByLabel("学校和导师允许我使用 AI 复盘").check()
  await button(page, "取消追问").click()
  expect(calls).toEqual([])
  await open.click()
  await expect(page.getByLabel("学校和导师允许我使用 AI 复盘")).not.toBeChecked()
  await page.getByLabel("学校和导师允许我使用 AI 复盘").check()
  await page.getByLabel(/我同意仅本次/).check()
  await button(page, "确认发送一次").click()
  await expect(page.locator(".mentor-copy")).toContainText("图文同时出现")
  expect(calls).toHaveLength(1)
  expect(JSON.parse(calls[0])).toEqual({
    mode: "review",
    service: "qwen",
    permitted: true,
    consent: true,
    turn: { id: "xiangbo-02", focus: 0, outcome: "unsure", question: "" },
  })
  const data = await workbench(page)
  expect(data["projects-v1"]).toContain('"aided":"千问"')
  await button(page, "再记一次").click()
  await expect(page.locator(".mentor-copy")).toHaveCount(0)
  await button(page, "还不能判断").click()
  await open.click()
  await expect(page.getByLabel(/我同意仅本次/)).not.toBeChecked()
  expect(calls).toHaveLength(1)
})
