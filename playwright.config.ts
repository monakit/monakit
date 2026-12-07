import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 4321);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Vite reloads the page once while it optimizes dependencies on a cold
  // dev server; one retry absorbs it, and Playwright reports the test as flaky.
  retries: 1,
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // The search page reads the Pagefind index from public/_pagefind, so build it
  // before the dev server starts. A server already on the port is reused.
  // `--ignore-lock` keeps Astro 7's dev server in the foreground, where
  // Playwright can own it: without it, Astro backgrounds itself when a coding
  // agent runs it, and exits when another dev server holds the lock.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm build:search-index && pnpm astro dev --port ${PORT} --ignore-lock`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
