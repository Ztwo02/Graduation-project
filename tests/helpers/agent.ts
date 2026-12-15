import { createQuota, type ModelOptions } from "../../web/lib/provider"

export { responseFromOpenAI } from "./response.mjs"
export const agentOptions = (fetcher: typeof fetch): ModelOptions => ({
  service: "openai",
  key: "local-test-value",
  timeout: 8000,
  quota: createQuota({ daily: 5, monthly: 10 }),
  fetcher,
})
