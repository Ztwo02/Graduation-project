import { expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

export async function audit(page: Page, label: string) {
  // Sample contrast at rest. Exclude open-ended motion and never change
  // the user's preference or disable the actual pointer transitions.
  await page.evaluate(async () => {
    await document.fonts.ready
    const active = document.getAnimations().filter((animation) => {
      const timing = animation.effect?.getComputedTiming()
      return (
        animation.playState === "running" &&
        typeof timing?.endTime === "number" &&
        timing.endTime <= 500
      )
    })
    await Promise.allSettled(active.map((a) => a.finished))
  })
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
