import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/setup.ts",
  workers: 2,
  forbidOnly: !!process.env.CI,
  timeout: 45_000,
  reporter: "list",
  projects: [
    { name: "shop day", testMatch: "shop-day.spec.ts", use: { baseURL: "http://localhost:4310" } },
    { name: "customers", testMatch: "customers.spec.ts", use: { baseURL: "http://localhost:4311" } },
  ],
  use: { screenshot: "only-on-failure", locale: "en-GB", actionTimeout: 10_000,
    launchOptions: { args: ["--host-resolver-rules=MAP shop.lan 127.0.0.1"] } },
});
