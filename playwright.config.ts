import { defineConfig, devices } from "@playwright/test";

const legacy = process.env.E2E_TARGET === "legacy";
const port = legacy ? 4174 : 4173;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${port}/mist-reader/`,
    trace: "on-first-retry",
    launchOptions: {
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: legacy
      ? `npx vite preview --outDir tests/e2e/legacy --port ${port} --strictPort`
      : `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}/mist-reader/`,
    reuseExistingServer: !process.env.CI,
  },
});
