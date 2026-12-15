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
                { id: "coffee-01", angle: "firstWeek" },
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
  await expect(area.locator("[data-choice]")).toHaveCount(3)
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

for (const mode of ["完整返回", "候选减少", "中途取消"]) {
  test("智能排序期间撤下作品后禁止展示旧推荐 · " + mode, async ({ page }) => {
    let checks = 0
    await page.route("**/api/catalog", (route) =>
      ++checks === 1 ? route.continue() : route.fulfill({ json: { version: "b".repeat(64) } }),
    )
    await page.route("**/api/coach", async (route) => {
      if (route.request().postDataJSON().mode === "parse") {
        return route.fulfill({
          json: { via: "ai", profile: { field: "design", industry: "retail", weeks: 8 } },
        })
      }
      if (mode === "中途取消") {
        await route.abort()
        return
      }
      const events = [
        { type: "meta", via: "ai" },
        { type: "item", value: { id: "herbal-01", angle: "method" } },
        ...(mode === "完整返回"
          ? [
              { type: "item", value: { id: "pear-01", angle: "scope" } },
              { type: "item", value: { id: "coffee-01", angle: "firstWeek" } },
            ]
          : []),
        { type: "end" },
      ]
      await route.fulfill({
        contentType: "application/x-ndjson",
        body: events.map((x) => JSON.stringify(x) + "\n").join(""),
      })
    })
    await page.goto("/")
    await page.getByRole("button", { name: "AI 选题", exact: true }).click()
    const area = page.getByRole("dialog", { name: "AI 选题助手" })
    await area.getByRole("button", { name: "AI 使用设置" }).click()
    await area.getByRole("checkbox", { name: /学校和导师/ }).check()
    await area.getByRole("checkbox", { name: /我同意本次/ }).check()
    await area.getByRole("textbox", { name: "描述你的选题条件" }).fill("我学设计，想做零售，八周")
    await area.getByRole("button", { name: "发送条件" }).click()
    let release: (() => void) | undefined
    if (mode === "中途取消") {
      const hold = new Promise<void>((resolve) => {
        release = resolve
      })
      await page.route("**/api/coach", async (route) => {
        await hold
        await route.abort().catch(() => {})
      })
    }
    try {
      await area.getByRole("button", { name: "确认条件，查看方向" }).click()
      if (mode === "中途取消") await area.getByRole("button", { name: "改用本地匹配" }).click()
      await expect(area.getByRole("alert").filter({ hasText: "作品库已更新" })).toBeVisible({
        timeout: 2200,
      })
      await expect(area.locator("[data-choice]")).toHaveCount(0)
      expect(checks).toBeGreaterThanOrEqual(2)
    } finally {
      release?.()
    }
  })
}
