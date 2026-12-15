import { expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

export async function audit(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready)
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze()
  const failures = violations.map((v) => ({
    id: v.id,
    count: v.nodes.length,
    sample: v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
  }))
  expect.soft(failures, label).toEqual([])
  expect
    .soft(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      label + " 页面横向溢出",
    )
    .toBe(true)
}
