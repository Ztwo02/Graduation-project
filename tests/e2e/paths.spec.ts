import { test, expect } from "@playwright/test"
import { PDFDocument } from "pdf-lib"
import { readFile } from "node:fs/promises"

test("同一作品的两个方向可以分别编辑、并排对比，打开旧稿时不替换学生的文字", async ({ page }) => {
  await page.goto("/works/xiangbo")
  await page.getByRole("link", { name: "看 2 个选题方向" }).click()
  const menu = page.getByRole("group", { name: "选题方向" })
  const one = menu.getByRole("button", { name: /解谜交互/ })
  const two = menu.getByRole("button", { name: /折页观察/ })
  const idea = page.getByRole("textbox", { name: "我想怎么改" })
  const add = page.getByRole("button", { name: "加入对比" })
  await expect(one).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("region", { name: "第一周小样" }).getByRole("listitem")).toHaveCount(
    3,
  )
  await idea.fill("我想从一只碗的边沿花纹开始。")
  await add.click()
  await two.focus()
  await page.keyboard.press("Space")
  await expect(two).toBeFocused()
  await expect(two).toHaveAttribute("aria-pressed", "true")
  await expect(page).toHaveURL(/\/works\/xiangbo\?direction=xiangbo-02#direction$/)
  await expect(idea).toHaveValue("")
  await expect(page.locator(".first-try")).toContainText("六个小矩形")
  await expect(page.locator(".bring-to-desk")).toContainText("纸质样")
  await add.click()
  await idea.fill("用本地陶片做电子折页。")
  await page.reload()
  await expect(two).toHaveAttribute("aria-pressed", "true")
  await expect(idea).toHaveValue("用本地陶片做电子折页。")
  await page.getByRole("link", { name: "写讨论单" }).click()
  await expect(page).toHaveURL(/direction=xiangbo-02$/)
  await expect(page.getByRole("textbox", { name: "我的不同之处" })).toHaveValue(
    "用本地陶片做电子折页。",
  )
  const ask = page.getByRole("textbox", { name: "想请导师确认" })
  await expect(ask).toHaveValue(/纸质样/)
  await ask.fill("只做电子版能满足学院要求吗？")
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "导出讨论单 PDF" }).click()
  const pdf = await download
  expect(pdf.suggestedFilename()).toMatch(/xiangbo-02\.pdf$/)
  expect((await PDFDocument.load(await readFile(await pdf.path()))).getPageCount()).toBe(1)
  await page.getByRole("link", { name: "回看方向与第一周任务" }).click()
  await expect(two).toHaveAttribute("aria-pressed", "true")
  await one.click()
  await expect(idea).toHaveValue("我想从一只碗的边沿花纹开始。")
  await page.getByRole("link", { name: /前往工作台对比 2/ }).click()
  await expect(page.locator("[data-compare]")).toHaveCount(2)
  const comparison = page.locator('[data-compare="xiangbo-02"]')
  await expect(comparison).toContainText("六面小草图")
  await comparison.getByRole("link", { name: "湘博寻宝记" }).click()
  await expect(two).toHaveAttribute("aria-pressed", "true")
  await idea.fill("改成两套折页顺序。")
  await page.getByRole("link", { name: "写讨论单" }).click()
  await expect(ask).toHaveValue("只做电子版能满足学院要求吗？")
})

test("按可查材料筛选，查阅完整论文、仓库和公示时说明不同证据边界", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "筛选", exact: true }).click()
  const panel = page.getByRole("dialog")
  await panel.getByRole("button", { name: "论文全文" }).click()
  await panel.getByRole("button", { name: "查看 10 件作品" }).click()
  await expect(page).toHaveURL(/record=fulltext/)
  await page.reload()
  await expect(page.locator("[data-work]")).toHaveCount(10)
  await page.locator('[data-work="portal"] .tile-link').click()
  const archive = page.locator("#source")
  await expect(archive).toContainText("图 31 至 33")
  await expect(archive.getByRole("link", { name: /看交互原型/ })).toHaveAttribute(
    "href",
    /\.pdf#page=24$/,
  )
  await expect(archive.getByRole("link", { name: /前往论文全文/ })).toHaveAttribute(
    "href",
    /essay\.utwente\.nl.*pdf/,
  )
  await page.goBack()
  await page.getByRole("button", { name: "移除筛选 论文全文" }).click()
  await expect(page.locator("[data-work]")).toHaveCount(36)
  await page.goto("/?record=repository#exhibits")
  await expect(page.locator("[data-work]")).toHaveCount(11)
  await page.locator('[data-work="travelee"] .tile-link').click()
  await expect(archive).toContainText("Live View AR")
  await expect(archive.getByRole("link", { name: /看导览样例/ })).toHaveAttribute(
    "href",
    "https://github.com/ycrao573/ar-tour-guide-fyp/tree/master/samples",
  )
  await expect(archive).toContainText("未取得校方认证")
  await page.goto("/works/exhibits")
  await expect(archive).toContainText("题名公示")
  await expect(archive).toContainText("方法与结论未知")
})

test("搜索和筛选命中第二条时打开正确方向，外来方向编号不会串稿", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "搜索作品" }).first().click()
  await page.getByRole("searchbox").fill("折页 观察")
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /一件藏品的折页观察指南/ })
    .click()
  const selected = page.locator('[data-direction="xiangbo-02"]')
  await expect(selected).toBeVisible()
  await page.getByRole("textbox", { name: "我想怎么改" }).fill("只属于折页的想法")
  await page.goto("/?q=湘博寻宝记&level=1&plan=month#exhibits")
  const tile = page.locator("[data-work]")
  await expect(tile).toHaveCount(1)
  await expect(tile).toContainText("折页观察指南")
  await tile.getByRole("link").click()
  await expect(selected).toBeVisible()
  await page.goto("/works/portal?direction=xiangbo-02#direction")
  await expect(page.getByText(/链接中的方向不可用/)).toBeVisible()
  await expect(page.locator("[data-direction]")).toHaveAttribute("data-direction", "portal-01")
  await expect(page.getByRole("textbox", { name: "我想怎么改" })).toHaveValue("")
  await expect(selected).toHaveCount(0)
})

test("参考作品只有第二条符合条件时，助手保留该方向，收藏也可选择此题", async ({ page }) => {
  await page.goto("/works/xiangbo")
  await page.getByRole("button", { name: "收藏《湘博寻宝记》" }).click()
  await page.getByRole("button", { name: "围绕这件作品选题" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("button", { name: "单人零预算，试算四周" }).click()
  await dialog.getByRole("button", { name: "确认条件，查看方向" }).click()
  const picked = dialog.locator("[data-choice]").first()
  await expect(picked).toHaveAttribute("data-choice", "xiangbo-02")
  await expect(dialog).not.toContainText("已排除《湘博寻宝记》")
  await picked.getByRole("link", { name: /湘博寻宝记.*高校公开/ }).click()
  await expect(page.locator("[data-direction]")).toHaveAttribute("data-direction", "xiangbo-02")
  await expect(page.locator("#direction")).toBeInViewport()
  await page.goto("/desk?tab=saved")
  const item = page.locator('[data-saved="xiangbo"]')
  await item.getByRole("combobox").selectOption("xiangbo-02")
  await expect(item.getByRole("link", { name: "写讨论单" })).toHaveAttribute(
    "href",
    /direction=xiangbo-02$/,
  )
  await item.getByRole("button", { name: "加入对比" }).click()
  await page.goto("/desk?tab=compare")
  await expect(page.locator("[data-compare]")).toHaveAttribute("data-compare", "xiangbo-02")
  await page.getByRole("link", { name: "写讨论单" }).click()
  await expect(page.getByRole("textbox", { name: "想请导师确认" })).toHaveValue(/纸质样/)
})

test("复制链接只带作品和方向，键盘能从文末回到当前选项", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copied = text
        },
      },
    })
  })
  await page.goto("/works/xiangbo?direction=xiangbo-02&q=个人关键词#direction")
  const field = page.getByRole("textbox", { name: "我想怎么改" })
  await field.fill("这是一条本人的想法")
  await page.getByRole("button", { name: "复制方向链接" }).click()
  await expect(page.locator("html")).toHaveAttribute(
    "data-copied",
    new URL("/works/xiangbo?direction=xiangbo-02#direction", page.url()).href,
  )
  const back = page.getByRole("button", { name: "回到方向选择" })
  await back.focus()
  await page.keyboard.press("Enter")
  const button = page.getByRole("button", { name: /折页观察指南/ })
  await expect(button).toBeFocused()
  await expect(button).toBeInViewport()
  await expect(field).toHaveValue("这是一条本人的想法")
  const first = page.getByRole("button", { name: /解谜交互/ })
  await first.focus()
  await page.keyboard.press("Enter")
  await expect(page.locator("[data-direction]")).toHaveAttribute("data-direction", "xiangbo-01")
  expect(await first.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await button.click()
  await expect(page.locator("[data-direction]")).toHaveAttribute("data-direction", "xiangbo-02")
  expect(await button.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s")
})

test("首周练习单只带当前方向与来源，可独立导出，资料更新后拦截旧页面", async ({ page }) => {
  let downloads = 0
  page.on("download", () => downloads++)
  await page.goto("/works/portal?direction=portal-02#direction")
  const button = page.getByRole("button", { name: "导出首周练习单 PDF" })
  const pending = page.waitForEvent("download")
  await button.click()
  const file = await pending
  expect(file.suggestedFilename()).toMatch(/首周练习单-portal-02\.pdf$/)
  const pdf = await PDFDocument.load(await readFile(await file.path()))
  expect(pdf.getPageCount()).toBe(1)
  expect(pdf.getTitle()).toContain(
    await page.locator('.path-choices [aria-pressed="true"] strong').innerText(),
  )
  await page.route("**/api/catalog", (route) =>
    route.fulfill({ json: { version: "a".repeat(64) } }),
  )
  await button.click()
  await expect(page.getByRole("alert").filter({ hasText: "作品库已更新" }).first()).toBeVisible()
  expect(downloads).toBe(1)
  await page.goto("/desk?tab=brief")
  await expect(page.getByRole("heading", { name: "先选一个方向" })).toBeVisible()
})
