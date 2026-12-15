import { defineConfig } from "@playwright/test"
import { existsSync } from "node:fs"
const defaultChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
const executablePath =
  process.env.CHROME_PATH || (existsSync(defaultChrome) ? defaultChrome : undefined)
const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3338"
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  retries: 0,
  timeout: 40000,
  expect: { timeout: 6000 },
  reporter: "list",
  use: {
    baseURL,
    locale: "zh-CN",
    launchOptions: { executablePath },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        url: baseURL,
        command: "npm run dev -- -p 3338",
        timeout: 120000,
        env: {
          NEXT_TELEMETRY_DISABLED: "1",
          ENABLE_AI: "false",
          OPENAI_API_KEY: "",
          DASHSCOPE_API_KEY: "",
          DATABASE_URL: "",
        },
        reuseExistingServer: true,
      },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
})
