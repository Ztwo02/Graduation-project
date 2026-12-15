import { defineConfig } from "@playwright/test"
import base from "./playwright.config"
const baseURL = "http://127.0.0.1:3341"
export default defineConfig({
  ...base,
  testDir: "./tests/openai",
  use: { ...base.use, baseURL },
  webServer: {
    url: baseURL,
    command:
      "node --import ./tests/helpers/mock-provider.mjs node_modules/next/dist/bin/next start web -H 127.0.0.1 -p 3341",
    timeout: 60000,
    reuseExistingServer: false,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      AI_PROVIDER: "openai",
      OPENAI_API_KEY: "mock-only",
      OPENAI_MODEL: "gpt-5-mini",
      DASHSCOPE_API_KEY: "",
      ENABLE_AI: "true",
      AI_CALLS_PER_DAY: "60",
      AI_CALLS_PER_MONTH: "480",
      DATABASE_URL: "",
    },
  },
})
