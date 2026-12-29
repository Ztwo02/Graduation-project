import { test, expect } from "@playwright/test"
import { localCatalog } from "../../web/lib/catalog"
import { published } from "../../web/lib/model"
import { computingRoutes, patternBlueprint } from "../../web/lib/computing"
import { designMarkdown, designReport } from "../../web/lib/design-review"
import { button } from "../helpers/planner"
import { exportDesign } from "../helpers/design-document"

const routes = computingRoutes(published(localCatalog))
for (const [i, r] of routes.entries()) {
  const width = [320, 390, 840, 1440][i % 4]
  test.describe("技术方案 · " + r.item.id, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: width < 900, isMobile: width < 900 })
    test("核对功能、数据、测试和讨论稿 · " + width, async ({ page }) => {
      const errors: string[] = []
      page.on("pageerror", (e) => errors.push(e.message))
      await page.route("**/api/coach", (route) => {
        errors.push("意外发送给模型")
        return route.abort()
      })
      await page.goto("/desk?tab=cs&direction=" + r.item.id)
      await expect(page.locator(".cs-reader")).toHaveAttribute("data-cs-route", r.item.id)
      await expect(page.locator(".cs-trace")).toContainText(r.pattern.edge.input)
      await button(page, "用这个方向设计").click()
      const plan = patternBlueprint(r)
      await expect(page.locator(".cs-editor h2")).toHaveText(r.item.title)
      await page
        .locator(".cs-editor nav")
        .getByRole("button", { name: /数据与接口/ })
        .click()
      const modes = page.locator(".cs-access select")
      await expect(modes).toHaveCount(r.pattern.data.length * 2)
      expect(
        await modes.evaluateAll((nodes) =>
          nodes.map((n) => (n as HTMLSelectElement).value || "none"),
        ),
      ).toEqual(r.pattern.data.flatMap((e) => e.access))
      const { md } = await exportDesign(page)
      expect(md).toBe(designMarkdown(designReport(plan, r)))
      expect(md).toContain(r.work.url)
      await expect(page.locator(".cs-document a")).toHaveAttribute("href", r.work.url)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true)
      expect(errors).toEqual([])
    })
  })
}
