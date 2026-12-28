import { defineConfig, devices } from "@playwright/test";

/** End-to-end tests against the production build (`npm run build` first; `npm run e2e` does both). */
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:4180", launchOptions: { args: GL }, trace: "retain-on-failure" },
  webServer: { command: "npx vite preview --host 127.0.0.1 --port 4180 --strictPort --bypass-lock", url: "http://127.0.0.1:4180", reuseExistingServer: false, timeout: 60_000 },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, testIgnore: /mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: { args: GL } }, testMatch: /mobile|labels|convenience/ },
  ],
});
