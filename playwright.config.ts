import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/tests/*.spec.ts",
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_URL ?? "http://127.0.0.1:3101",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  workers: 2,
  webServer: process.env.TEST_URL
    ? undefined
    : {
        command: "pnpm start -p 3101 -H 127.0.0.1",
        url: "http://127.0.0.1:3101/gate",
        reuseExistingServer: false,
        env: {
          DEMO_PASSCODE: "batch-test",
          SESSION_SECRET: "test-suite-only-session-secret-local-test",
          BATCH_MCP_TOKEN: "test-suite-only-batch-mcp-token-local-test",
          APP_MODE: "replay",
          ALLOW_REAL_ORDERS: "false",
        },
      },
});
