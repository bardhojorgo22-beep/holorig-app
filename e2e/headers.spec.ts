/**
 * Runs pages with the production response headers from public/_headers applied (Cloudflare Pages adds them;
 * `vite preview` doesn't), so a Content-Security-Policy that breaks the 3D (WebAssembly model decoding, workers)
 * or anything else fails here instead of on the live site.
 */
import { readFileSync } from "node:fs";
import { test, expect } from "./fixtures";

const txt = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
const block = txt.split(/\n(?=\S)/).find((b) => b.startsWith("/*")) ?? "";
const HEADERS = Object.fromEntries(
  block.split("\n").slice(1).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()])
);

test.beforeEach(async ({ context, baseURL }) => {
  expect(HEADERS["Content-Security-Policy"]).toBeTruthy();
  await context.route(`${baseURL}/**`, async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, headers: { ...r.headers(), ...HEADERS } });
  });
});

for (const path of ["/?low=1", "/builder/?low=1#preset=1440p", "/builder/?q=high#preset=sff"]) {
  test(`3D starts under the production CSP: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
    await expect(page.locator("#skeleton.error")).toHaveCount(0);
    expect(await page.evaluate(() => !!(window as unknown as { holorig?: { view?: unknown } }).holorig?.view)).toBe(true);
  });
}

test("content pages load under the production CSP", async ({ page }) => {
  for (const path of ["/about/", "/credits/", "/privacy/", "/guides/", "/parts/amd-ryzen-7-9800x3d/"]) {
    await page.goto(path);
    await page.waitForLoadState("load");
  }
});
