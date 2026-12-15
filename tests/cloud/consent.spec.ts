import { expect, test } from "@playwright/test"
import { makeCoachHandler } from "../../web/lib/coach-handler"
import { createQuota } from "../../web/lib/provider"
import { localCatalog } from "../../web/lib/catalog"
test("只有明确确认两项后才请求模型。核验后的选题顺序和辅助记录可追溯", async ({ page }) => {
  const calls: string[] = []
  const handler = makeCoachHandler(async () => localCatalog, {
    key: "test-only",
    timeout: 1500,
    quota: createQuota({ daily: 6, monthly: 10 }),
    fetcher: async (_url, options) => {
      const { response_format: format } = JSON.parse(String(options?.body))
      const operation = format.json_schema.name
      calls.push(operation)
      const payload =
        operation === "extract_constraints"
          ? {
              field: "design",
              industry: "retail",
              weeks: 8,
              budget: null,
              teamSize: null,
              level: null,
              excluded: [],
            }
          : {
              items: [
                { id: "herbal-01", angle: "method" },
                { id: "pear-01", angle: "scope" },
              ],
            }
      return Response.json({ choices: [{ message: { content: JSON.stringify(payload) } }] })
    },
  })
  await page.route("**/api/coach", async (route) => {
    const rq = route.request()
    const result = await handler(
      new Request(rq.url(), {
        method: "POST",
        headers: { Origin: new URL(rq.url()).origin, "Content-Type": "application/json" },
        body: rq.postData(),
      }),
    )
    await route.fulfill({
      status: result.status,
      body: await result.text(),
      headers: Object.fromEntries(result.headers.entries()),
    })
  })
  await page.goto("/")
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  const area = page.getByRole("dialog", { name: "AI 选题助手" })
  await area.getByRole("button", { name: "AI 使用设置" }).click()
  await area.getByRole("checkbox", { name: /学校和导师/ }).check()
  await area.getByRole("textbox", { name: "描述你的选题条件" }).fill("学设计，做零售行业包装，八周")
  await area.getByRole("button", { name: "发送条件" }).click()
  await area.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(area.locator("[data-choice]")).toHaveCount(2)
  expect(calls).toHaveLength(0)
  await area.getByRole("button", { name: "AI 使用设置" }).click()
  await area.getByRole("checkbox", { name: /我同意本次/ }).check()
  await area.getByRole("textbox", { name: "描述你的选题条件" }).fill("偏好礼盒")
  await area.getByRole("button", { name: "发送条件" }).click()
  await expect(area.getByText(/AI 已整理条件/)).toBeVisible()
  await area.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(area.locator("[data-choice]").first()).toHaveAttribute("data-choice", "herbal-01")
  expect(calls).toEqual(["extract_constraints", "choose_topics"])
  await area.locator("[data-choice]").first().getByRole("link", { name: "写讨论单" }).click()
  await expect(page.getByRole("textbox", { name: "AI 使用说明" })).toHaveValue(/千问/)
  await page.reload()
  await expect(page.getByRole("textbox", { name: "AI 使用说明" })).toHaveValue(/千问/)
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  await area.getByRole("button", { name: "AI 使用设置" }).click()
  await expect(area.getByRole("checkbox", { name: /我同意本次/ })).not.toBeChecked()
})
