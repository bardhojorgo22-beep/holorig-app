import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const ready = (page: Page) => page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });

test("the demo shop shows its own name and prices, no other stores, and writes the order", async ({ page }) => {
  await page.goto("/shop/demo/?low=1");
  await ready(page);
  await expect(page.locator(".site-header .brand")).toHaveText("Demo PC Shop");
  await expect(page.locator(".demo-tag")).toBeVisible();
  await expect(page.locator("#total-sub")).toContainText("Prices from Demo PC Shop");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as { holorig: { view: { settled(): boolean } } }).holorig.view.settled(), null, { timeout: 60_000 });
  await page.locator("#labels .label3d[data-shown]").first().click();
  await expect(page.locator("#spec-card .pd-price")).toBeVisible();
  await expect(page.locator("#spec-card .pd-other, #spec-card .pd-buy, #spec-card [data-ebay]")).toHaveCount(0);
  await page.locator("#spec-card .close").click();
  await page.locator(".send").click();
  const total = await page.locator("#total-sum").textContent();
  await expect(page.locator(".dialog textarea")).toHaveValue(new RegExp(`Total: \\${total}[\\s\\S]*/shop/demo/#s=2`));
});

test("a shop owner pastes a price list and opens their own builder", async ({ page }) => {
  await page.goto("/for-shops/");
  await page.locator("#try-name").fill("Test Shop");
  await page.locator("#try-example").click();
  await expect(page.locator("#try-out h3")).toHaveText(/We recognised (\d+) of \1 products/);
  await page.locator("#try-out a.primary").click();
  await ready(page);
  await expect(page.locator(".site-header .brand")).toHaveText("Test Shop");
  await expect(page.locator("#status-pill")).toContainText("Compatible");
});

for (const width of [320, 390, 1280]) {
  test(`shop pages don't scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/for-shops/", "/for-shops/sq/", "/fit/", "/shop/demo/?low=1", "/builder/?low=1", "/about/"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
}
