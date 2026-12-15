import { defineConfig } from "@playwright/test"
import base from "./playwright.config"

// A separate suite keeps a full catalogue review out of the quick UI loop.
export default defineConfig({
  ...base,
  testDir: "./tests/topics",
  projects: [{ name: "topics" }],
  fullyParallel: true,
  workers: 4,
  use: { ...base.use, reducedMotion: "reduce" },
})
