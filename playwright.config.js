import { defineConfig, devices } from "@playwright/test";

// CHROME_PATH ist optional: damit nutzen die Tests ein installiertes Chrome statt des Playwright-Browsers
const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 20_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  webServer: {
    command: "node tests/serve.mjs 4173",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI
  },
  use: { baseURL: "http://localhost:4173", launchOptions },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "reduced", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" } }
  ]
});
