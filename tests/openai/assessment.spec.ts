import { test } from "@playwright/test"
import { includeLocalBuild } from "../helpers/build"
import { exerciseReview } from "../helpers/assessment"

test("OpenAI Agents模拟技术评审只传两项，采纳本人改稿、重审再授权、导出和撤回均可核对", async ({
  page,
}) => {
  test.setTimeout(95000)
  await exerciseReview(page, "openai", includeLocalBuild)
})
