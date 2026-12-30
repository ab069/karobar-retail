import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/setup.ts",
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 45_000,
  reporter: "list",
  use: { baseURL: "http://localhost:4310", screenshot: "only-on-failure", locale: "en-GB", actionTimeout: 10_000,
    launchOptions: { args: ["--host-resolver-rules=MAP shop.lan 127.0.0.1"] } },
});
