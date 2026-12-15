import { defineConfig } from "@playwright/test"
import base from "./playwright.config"
const baseURL = "http://127.0.0.1:3340"
export default defineConfig({
  ...base,
  testDir: "./tests/cloud",
  use: { ...base.use, baseURL },
  webServer: {
    url: baseURL,
    command: "npm start -- -p 3340",
    timeout: 60000,
    reuseExistingServer: false,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      AI_PROVIDER: "qwen",
      OPENAI_API_KEY: "",
      DASHSCOPE_WORKSPACE_ID: "",
      DASHSCOPE_API_KEY: "mock-only",
      ENABLE_AI: "true",
      DATABASE_URL: "",
    },
  },
})
