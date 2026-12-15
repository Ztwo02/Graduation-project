import { expect, test, type Page } from "@playwright/test"
const panel = (p: Page) => p.getByRole("dialog", { name: "AI 选题助手" })
test("助手只在本机处理条件，结果包含可核对的原作与选题动作", async ({ page }) => {
  const requests: string[] = []
  page.on("request", (rq) => {
    if (rq.url().includes("/api/coach")) requests.push(rq.url())
  })
  await page.goto("/")
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  const coach = panel(page)
  await expect(coach.getByText("本地条件匹配", { exact: true })).toBeVisible()
  await coach
    .getByRole("textbox", { name: "描述你的选题条件" })
    .fill("计算机专业，想做博物馆检索，六周，零预算，没有设备，不做访谈")
  await coach.getByRole("button", { name: "发送条件" }).click()
  await expect(coach.getByLabel("可用周数")).toHaveValue("6")
  await expect(coach.getByLabel("预算上限（元）")).toHaveValue("0")
  await expect(coach.getByRole("checkbox", { name: "受访者" })).toBeChecked()
  await coach.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(coach.locator("[data-choice]")).toHaveCount(3)
  const first = coach.locator("[data-choice]").first()
  await expect(first).toHaveAttribute("data-choice", "virtual-museum-01")
  await expect(coach.getByText("面向小型展览的藏品检索", { exact: true })).toBeVisible()
  await expect(coach.getByRole("link", { name: /查看原作/ }).first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  )
  await first.getByRole("button", { name: "加入对比" }).click()
  await expect(coach.getByRole("button", { name: "移出对比" })).toBeVisible()
  await first.getByRole("link", { name: "写讨论单" }).click()
  await expect(page.getByRole("textbox", { name: "暂定题目" })).toHaveValue(
    "面向小型展览的藏品检索",
  )
  await expect(coach).toHaveCount(0)
  expect(requests).toEqual([])
})
test("手填和追问可用，过短的周期不放宽，增加周数可以重选", async ({ page }) => {
  await page.goto("/works/xiangbo")
  await page.getByRole("button", { name: "围绕这件作品选题" }).click()
  const coach = panel(page)
  await expect(coach.getByText(/湘博寻宝记/).first()).toBeVisible()
  await coach.getByRole("button", { name: "手动选条件" }).click()
  await coach.getByLabel("可用周数").fill("1")
  await coach.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(coach.getByText(/最短预计周期/)).toBeVisible()
  await expect(coach.locator("[data-choice]")).toHaveCount(0)
  await coach.getByRole("textbox", { name: "描述你的选题条件" }).fill("还有八周，学设计")
  await coach.getByRole("button", { name: "发送条件" }).click()
  await expect(coach.getByLabel("可用周数")).toHaveValue("8")
  await coach.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(coach.locator("[data-choice]")).toHaveCount(3)
  await expect(coach.locator("[data-choice]").first()).toHaveAttribute("data-choice", "xiangbo-01")
  expect(await coach.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await page.keyboard.press("Escape")
  await expect(coach).toHaveCount(0)
})
test("不将代写和个人信息交给模型", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  const coach = panel(page)
  for (const [message, pattern] of [
    ["帮我代写论文", /自己完成/],
    ["我是张三，学号为12345678", /删除姓名/],
  ] as const) {
    await coach.getByRole("textbox", { name: "描述你的选题条件" }).fill(message)
    await coach.getByRole("button", { name: "发送条件" }).click()
    await expect(coach.getByRole("alert")).toHaveText(pattern)
  }
})
test("取消追问后保留上一轮条件，在编辑页移除参考作品会同步清除默认行业", async ({ page }) => {
  await page.goto("/works/xiangbo")
  await page.getByRole("button", { name: "围绕这件作品选题" }).click()
  const coach = panel(page)
  const send = async (text: string) => {
    await coach.getByRole("textbox", { name: "描述你的选题条件" }).fill(text)
    await coach.getByRole("button", { name: "发送条件" }).click()
  }
  await send("我学设计，还有八周")
  await coach.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(coach.locator("[data-choice]")).toHaveCount(3)
  await send("改为一周")
  await coach.getByRole("button", { name: "返回", exact: true }).click()
  await expect(coach.locator(".constraints-title")).toContainText("8 周")
  await expect(coach.locator("[data-choice]")).toHaveCount(3)
  await coach.getByRole("button", { name: "修改条件" }).click()
  await coach.getByRole("button", { name: "移除参考作品" }).click()
  await expect(coach.getByLabel("所在行业")).toHaveValue("")
  await coach.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(coach.locator("[data-choice]")).toHaveCount(3)
})

test("一周空结果能预填四周，返回或确认都保留其余限制，不会提前请求", async ({ page }) => {
  let checks = 0
  page.on("request", (request) => {
    if (request.url().endsWith("/api/catalog")) checks++
  })
  await page.goto("/")
  await page.getByRole("button", { name: "AI 选题", exact: true }).click()
  const coach = panel(page)
  await coach.getByRole("button", { name: "单人零预算，试算四周" }).click()
  await coach.getByLabel("专业方向").selectOption("software")
  await coach.getByLabel("所在行业").selectOption("campus")
  await coach.getByLabel("可用周数").fill("1")
  const submit = coach.getByRole("button", { name: "确认条件，查看方向" })
  await submit.click()
  await expect(coach.locator(".no-match")).toContainText("还差 3 周")
  await expect(coach.locator("[data-choice]")).toHaveCount(0)
  const before = checks
  const retry = coach.getByRole("button", { name: "按 4 周试算" })
  await retry.click()
  await expect(coach.getByLabel("可用周数")).toHaveValue("4")
  await expect(coach.getByLabel("预算上限（元）")).toHaveValue("0")
  await expect(coach.getByLabel("团队人数")).toHaveValue("1")
  await expect(coach.locator(".exclude input:checked")).toHaveCount(4)
  await coach.getByRole("button", { name: "返回", exact: true }).click()
  await expect(coach.locator(".constraints-title")).toContainText("1 周")
  await retry.click()
  expect(checks).toBe(before)
  await submit.click()
  const items = coach.locator("[data-choice]")
  await expect(items).toHaveCount(3)
  expect(
    await items.evaluateAll((cards) => cards.map((card) => card.getAttribute("data-choice"))),
  ).toEqual(["study-room-01", "view-campus-02", "faculty-02"])
  expect(checks).toBeGreaterThan(before)
})
test("只在本地试算并解释为什么不能用当前原作", async ({ page }) => {
  await page.goto("/works/pear")
  await page.getByRole("button", { name: "围绕这件作品选题" }).click()
  const coach = panel(page)
  await coach.getByRole("button", { name: "单人零预算，试算四周" }).click()
  await expect(coach.getByLabel("专业方向")).toHaveValue("design")
  await expect(coach.getByLabel("所在行业")).toHaveValue("retail")
  await coach.getByRole("button", { name: "确认条件，查看方向" }).click()
  await expect(coach.locator(".generation")).toContainText("还差 35 元")
  await expect(coach.locator("[data-choice]")).toHaveCount(2)
  await expect(coach.locator("[data-choice]").first()).toHaveAttribute("data-choice", "coffee-01")
  await expect(coach.locator("[data-choice]").last()).toHaveAttribute("data-choice", "meal-01")
})
