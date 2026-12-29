import { defineConfig, devices } from "@playwright/test";

/** End-to-end tests against the production build (`npm run build` first; `npm run e2e` does both). */
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

/** E2E_PORT and E2E_WORKERS let several copies of the repo run their tests side by side. */
const PORT = process.env.E2E_PORT || "4180";
const URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS || 4),
  reporter: [["list"]],
  use: { baseURL: URL, launchOptions: { args: GL }, trace: "retain-on-failure" },
  webServer: { command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`, url: URL, reuseExistingServer: false, timeout: 60_000 },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, testIgnore: /mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: { args: GL } }, testMatch: /mobile|labels|convenience/ },
  ],
});
