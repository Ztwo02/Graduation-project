import { test, expect } from "@playwright/test"
test("键盘搜索、侧栏焦点返回和减少动态偏好", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const search = page.getByRole("button", { name: "搜索作品" })
  await expect(page.locator('[data-work="pear"] button')).toBeEnabled()
  await search.focus()
  await page.keyboard.press("Control+k")
  await expect(page.getByRole("searchbox")).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(search).toBeFocused()
  const trigger = page.getByRole("button", { name: "AI 选题", exact: true })
  await trigger.click()
  const drawer = page.getByRole("dialog", { name: "AI 选题助手" })
  await expect(drawer).toBeVisible()
  expect(await drawer.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s")
  await page.keyboard.press("Escape")
  await expect(trigger).toBeFocused()
  const next = page.getByRole("button", { name: "下一件" })
  await next.click()
  await expect(page.getByRole("heading", { name: "镜头流转", level: 1 })).toBeVisible()
  expect(
    await page.locator(".frame.selected").evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe("0s")
})
test("浏览器禁止存储时提示，单页操作仍可使用", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("权限被禁用")
      },
    }),
  )
  await page.goto("/")
  await expect(page.getByRole("alert").filter({ hasText: "浏览器无法保存" })).toBeVisible()
  await page.locator('[data-work="pear"] button').click()
  await page
    .getByRole("link", { name: /我的收藏/ })
    .first()
    .click()
  await expect(page.locator("[data-saved]")).toHaveCount(1)
  await page.getByRole("button", { name: "清空本机内容" }).click()
  await page.getByRole("button", { name: "确认清除" }).click()
  await expect(page.getByRole("heading", { name: "还没有收藏作品" })).toBeVisible()
})
test("鼠标翻页有轻量过渡，键盘操作即时响应", async ({ page }) => {
  await page.goto("/")
  await expect(page.locator('[data-work="pear"] button')).toBeEnabled()
  const next = page.getByRole("button", { name: "下一件" })
  await next.click()
  await expect(page.locator(".frame.selected")).not.toHaveCSS("transition-duration", "0s", {
    timeout: 1400,
  })
  await next.focus()
  await next.press("Enter")
  await expect(page.locator(".frame.selected")).toHaveCSS("transition-duration", "0s")
})
