import { defineConfig } from "@playwright/test"
import base from "./playwright.config"
// Each device exercises the production minute limit in its own process.
// A slow or fast suite must not change the allowance seen by the next device.
const port = (index: number) => 3341 + index * 2
const address = (index: number) => "http://127.0.0.1:" + port(index)
export default defineConfig({
  ...base,
  testDir: "./tests/openai",
  projects: base.projects!.map((project, i) => ({
    ...project,
    use: { ...project.use, baseURL: address(i) },
  })),
  webServer: base.projects!.map((_, i) => ({
    url: address(i),
    command:
      "node --import ./tests/helpers/mock-provider.mjs node_modules/next/dist/bin/next start web -H 127.0.0.1 -p " +
      port(i),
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
  })),
})
