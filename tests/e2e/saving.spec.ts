import { expect, test } from "@playwright/test"

test("快速刷新也能恢复笔记、草稿和清空操作，完成后不保留待写内容", async ({ page }) => {
  await page.goto("/works/pear")
  await page.getByRole("button", { name: /收藏《梨小甜/ }).click()
  await page.goto("/desk?tab=saved")
  const note = page.locator("[data-saved] textarea").first()
  await note.fill("刚打完这句马上刷新")
  await page.reload()
  await expect(note).toHaveValue("刚打完这句马上刷新")
  await page.getByRole("link", { name: "写讨论单" }).first().click()
  const question = page.getByRole("textbox", { name: "想请导师确认" })
  await question.fill("这个方法能否支持我的题目？")
  await page.reload()
  await expect(question).toHaveValue("这个方法能否支持我的题目？")
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("grad-compass-pending-v1")))
    .toBeNull()
  await page.getByRole("button", { name: "清空本机内容" }).click()
  await page.getByRole("button", { name: "确认清除" }).click()
  await page.reload()
  await expect(question).toHaveValue("")
  await page.goto("/desk?tab=saved")
  await expect(page.getByRole("heading", { name: "还没有收藏作品" })).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("grad-compass-pending-v1")))
    .toBeNull()
})
test("两个标签页分别编辑同一讨论单的不同字段，合并后均保留", async ({ page, context }) => {
  const second = await context.newPage()
  const url = "/desk?tab=brief&direction=pear-01"
  await Promise.all([page.goto(url), second.goto(url)])
  const title = page.getByRole("textbox", { name: "暂定题目" })
  const question = second.getByRole("textbox", { name: "想请导师确认" })
  await Promise.all([title.fill("另一个包装材料"), question.fill("测试几种纸张？")])
  await expect(page.getByRole("textbox", { name: "想请导师确认" })).toHaveValue("测试几种纸张？")
  await expect(second.getByRole("textbox", { name: "暂定题目" })).toHaveValue("另一个包装材料")
  await second.close()
  await page.reload()
  await expect(title).toHaveValue("另一个包装材料")
  await expect(page.getByRole("textbox", { name: "想请导师确认" })).toHaveValue("测试几种纸张？")
})

test("禁用 IndexedDB 时在本标签页恢复草稿，未能核实持久删除时明确告知", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("未授权")
      },
    }),
  )
  await page.goto("/desk?tab=brief&direction=pear-01")
  const title = page.getByRole("textbox", { name: "暂定题目" })
  await title.fill("标签页恢复演示")
  await page.reload()
  await expect(title).toHaveValue("标签页恢复演示", { timeout: 2200 })
  await expect(page.getByRole("alert").filter({ hasText: "当前标签页" }).first()).toBeVisible()
  await page.getByRole("button", { name: "清空本机内容" }).click()
  await page.getByRole("button", { name: "确认清除" }).click()
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: /无法确认.*清除/ })
      .first(),
  ).toBeVisible()
  await expect(page.getByText("已清空本机工作台")).toHaveCount(0)
  await page.reload()
  await expect(title).not.toHaveValue("标签页恢复演示")
})
test("写入失败后保留个人编辑，其他标签页更新不覆盖，清空操作会删除旧记录", async ({
  page,
  context,
}) => {
  const url = "/desk?tab=brief&direction=pear-01"
  await page.goto(url)
  const title = page.getByRole("textbox", { name: "暂定题目" })
  await title.fill("已保存的草稿")
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("grad-compass-pending-v1")))
    .toBeNull()
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "student") throw new DOMException("空间不足", "QuotaExceededError")
      return put.apply(this, args)
    }
  })
  await title.fill("临时编辑内容")
  await expect(page.getByRole("alert").filter({ hasText: /浏览器无法保存/ })).toBeVisible()
  const second = await context.newPage()
  await second.goto("/works/pear")
  await second.getByRole("button", { name: /收藏《梨小甜/ }).click()
  await expect(second.getByRole("button", { name: /已收藏/ })).toBeVisible()
  await expect
    .poll(() => second.evaluate(() => sessionStorage.getItem("grad-compass-pending-v1")))
    .toBeNull()
  await expect(page.getByRole("alert").filter({ hasText: /浏览器无法保存/ })).toBeVisible({
    timeout: 2000,
  })
  await expect(title).toHaveValue("临时编辑内容", { timeout: 2000 })
  await page.getByRole("button", { name: "清空本机内容" }).click()
  await page.getByRole("button", { name: "确认清除" }).click()
  await expect(page.getByText("已清空本机工作台")).toBeVisible()
  await page.reload()
  await expect(title).toHaveValue("农产品包装的系列识别设计")
  await expect(second.getByRole("button", { name: /^收藏《梨小甜/ })).toBeVisible()
  await second.close()
})
test("持久和会话存储都不可用时，提示当前页面限制且可以继续编辑", async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ["indexedDB", "sessionStorage"])
      Object.defineProperty(window, key, {
        get() {
          throw new Error("禁用")
        },
      })
  })
  await page.goto("/desk?tab=brief&direction=pear-01")
  const title = page.getByRole("textbox", { name: "暂定题目" })
  await title.fill("我仍想写下这个问题")
  await expect(title).toHaveValue("我仍想写下这个问题")
  await expect(page.getByRole("alert").filter({ hasText: /仅保留在当前页面/ })).toBeVisible()
})
