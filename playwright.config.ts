import { defineConfig, devices } from "@playwright/test";

const port = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run db:deploy && npm run db:seed && npm run dev -- --hostname 127.0.0.1 --port 3100",
    url: `http://127.0.0.1:${port}/login`,
    env: {
      DATABASE_URL: "file:./e2e.db",
      NEXT_DIST_DIR: ".next-e2e",
      SESSION_SECRET: "playwright-local-test-secret",
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
