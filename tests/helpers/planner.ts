import { expect, type Page } from "@playwright/test"

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
export const planURL = "/desk?tab=plan"
export async function describeInterest(page: Page, index = 0) {
  await page.goto(planURL)
  await page.locator(".plan-examples button").nth(index).click()
  await button(page, "梳理我的条件").click()
  await expect(page.getByRole("heading", { name: "这次毕设，你能用上什么？" })).toBeVisible()
}
export async function pick(page: Page) {
  await button(page, "找适合我的方向").click()
  await button(page, "用这个方向定题").click()
  await page.locator(".use-example button").first().click()
}
export async function save(page: Page) {
  await button(page, "生成并保存方案").click()
  await expect(page.locator(".today")).toBeVisible()
}

export async function workbench(page: Page) {
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("grad-compass-pending-v1")))
    .toBeNull()
  return page.evaluate(
    async () =>
      new Promise<Record<string, string>>((resolve, reject) => {
        const req = indexedDB.open("grad-compass")
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction("student")
          const store = tx.objectStore("student")
          const all: Record<string, string> = {}
          for (const key of [
            "workbench-v1",
            "projects-v1",
            "notebooks-v1",
            "designs-v1",
            "design-reviews-v1",
            "implementations-v1",
          ]) {
            const get = store.get(key)
            get.onsuccess = () => {
              if (get.result) all[key] = JSON.stringify(get.result)
            }
          }
          tx.oncomplete = () => {
            db.close()
            resolve(all)
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
  )
}
