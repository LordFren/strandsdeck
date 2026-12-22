import { defineConfig } from "@playwright/test";

/** Browser tests, on the built Chromium extension: `pnpm test:browser`. */
export default defineConfig({
  testDir: "e2e",
  // Not *.test.ts: those are the unit tests (vitest).
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  timeout: 45_000,
  reporter: "list",
  use: { actionTimeout: 5000 },
});
