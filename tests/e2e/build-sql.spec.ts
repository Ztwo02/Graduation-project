import { expect, test, type Locator } from "@playwright/test"
import { button } from "../helpers/planner"
import { requests } from "../helpers/assessment"
import { seedBuild } from "../helpers/build"
import { audit } from "../helpers/accessibility"

test("键盘或触屏查看、复制和撤回试插数据，浏览器拒绝时仍能手选", async ({ page, hasTouch }) => {
  const calls = requests(page)
  const attempted: string[] = []
  // Exercise permissions without replacing the operator's system clipboard.
  await page.exposeFunction("copySample", (sql: string) => {
    attempted.push(sql)
    if (attempted.length === 2) throw Error("denied")
  })
  await page.addInitScript(() => {
    const copy = (window as unknown as { copySample: (sql: string) => Promise<void> }).copySample
    Object.defineProperty(navigator, "clipboard", { value: { writeText: copy } })
  })
  async function use(control: Locator) {
    if (hasTouch) await control.tap()
    else {
      await control.focus()
      await control.press("Enter")
    }
  }
  await seedBuild(page)
  await use(button(page, "起草全案表与接口"))
  const title = page.getByRole("heading", { name: "核对 1 张表" })
  await expect(title).toBeFocused()
  if (!hasTouch) await expect(title).toHaveCSS("outline-style", "solid")
  await use(page.getByText("查看全案 SQLite 建表语句"))
  await use(button(page, "复制建表语句"))
  await expect(page.getByText("已复制全部表的建表语句。")).toBeVisible()
  await use(page.getByText("试插虚构数据", { exact: true }))
  await use(button(page, "复制试插语句"))
  await expect(page.getByText("浏览器未允许复制。请手动选中上方语句。")).toBeVisible()
  await audit(page, "展开全案建表与虚构数据两段语句")
  await use(button(page, "复制试插语句"))
  await expect(page.getByText("已复制虚构数据和回查语句。")).toBeVisible()
  const schema = await page.getByLabel("SQLite 建表语句", { exact: true }).innerText()
  const practice = await page.getByLabel("试插和回查语句").innerText()
  expect(attempted).toEqual([schema, practice, practice])
  expect(schema).not.toMatch(/B01|INSERT/)
  expect(practice).toContain("'B01', 'A', 540, 600")
  // A changed catalogue must stop clipboard export before writing again.
  await page.route("**/api/catalog", (r) => r.fulfill({ json: { version: "b".repeat(64) } }))
  await use(button(page, "复制试插语句"))
  await expect(page.locator(".cs-editor")).toContainText("暂停引用和导出")
  await expect(button(page, "复制试插语句")).toHaveCount(0)
  expect(attempted).toHaveLength(3)
  expect(calls).toEqual([])
})
