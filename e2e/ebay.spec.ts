/** eBay listing box: loads after the page, sits apart from the retailer price, shows nothing without a match. */
import { test, expect, openBuilder } from "./fixtures";

/** The part card opens from a 3D label (rows open the picker). */
async function openCard(page: import("@playwright/test").Page, label: string) {
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as { holorig: { view: { settled(): boolean } } }).holorig.view.settled(), null, { timeout: 60_000 });
  await page.locator("#labels .label3d[data-shown]", { hasText: label }).first().click();
}

const AT = new Date(Date.now() - 20 * 60_000).toISOString();

test.beforeEach(async ({ page }) => {
  // local previews have no Pages Functions: switch the box on and answer /api/prices here
  await page.addInitScript(() => localStorage.setItem("holorig-ebay", "1"));
  await page.route("**/api/prices?**", async (route) => {
    const ids = (new URL(route.request().url()).searchParams.get("ids") || "").split(",");
    const quotes = Object.fromEntries(ids.map((id) => [id, id.includes("rtx-5070") ? { amount: 559.99, price: 549.99, shipping: 10, currency: "USD", url: "https://www.ebay.com/itm/123456789012", title: "NVIDIA GeForce RTX 5070 Founders Edition", checked: AT.slice(0, 10), at: AT, source: "eBay listing", live: true } : null]));
    await route.fulfill({ json: { source: "ebay-browse", live: true, currency: "USD", quotes, pending: [] } });
  });
});

test("builder part card: retailer price first, eBay listing in its own box with time and plain link", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await openCard(page, "Graphics card");
  const card = page.locator("#spec-card");
  await expect(card.locator(".price-row .price")).toBeVisible();
  const box = card.locator(".ebay-box");
  await expect(box).toContainText(/eBay: \$559\.99/);
  await expect(box).toContainText(/as of \d{1,2}:\d{2}/);
  await expect(box).toContainText(/Marketplace listing/i);
  await expect(box.locator("a")).toHaveAttribute("href", "https://www.ebay.com/itm/123456789012");
  // the build total still uses the retailer price
  await expect(page.locator("#total-sum")).toContainText("$2,261.93");
});

test("no confident match: no eBay box at all", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await openCard(page, "CPU");
  await expect(page.locator("#spec-card .price-row .price")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator("#spec-card .ebay-box")).toHaveCount(0);
});

test("part page: eBay box after the dated price", async ({ page }) => {
  await page.goto("/parts/nvidia-geforce-rtx-5070-founders-edition/");
  await expect(page.locator(".price-row")).toContainText(/checked on/);
  await expect(page.locator(".ebay-box")).toContainText(/eBay: \$559\.99/);
});
