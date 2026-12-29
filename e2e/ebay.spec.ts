/** eBay listing box: loads after the page, sits apart from the retailer price, shows nothing without a match. */
import { test, expect, openBuilder } from "./fixtures";

/** The part card opens from a 3D label (rows open the picker). */
async function openCard(page: import("@playwright/test").Page, label: string) {
  if ((await page.locator("#explode").getAttribute("aria-pressed")) !== "true") await page.locator("#explode").click();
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

test("builder part panel: retailer price first, then one compact eBay line with time and a plain link", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await openCard(page, "Graphics card");
  const card = page.locator("#spec-card");
  await expect(card.locator(".pd-price .price")).toBeVisible();
  const box = card.locator(".ebay-box.line");
  await expect(box).toContainText(/Also on eBay: \$559\.99 \(new, incl\. shipping\) · as of \d{1,2}:\d{2}/);
  await expect(box).toContainText(/Not used in the build total/i);
  await expect(box.locator("a")).toHaveAttribute("href", "https://www.ebay.com/itm/123456789012");
  // one eBay link, not two: the eBay store search is gone once the listing shows
  await expect(card.locator('a[href*="ebay.com"]')).toHaveCount(1);
  // the build total still uses the retailer price
  // (added up from the list, because the starter build swaps parts as their prices expire)
  const rows = await page.locator("#part-list .row .price").allTextContents();
  const sum = rows.reduce((n, t) => n + Number(t.replace(/[^0-9.]/g, "")), 0);
  expect(rows.length).toBeGreaterThan(6);
  expect(Number((await page.locator("#total-sum").textContent())!.replace(/[^0-9.]/g, ""))).toBeCloseTo(sum, 2);
});

test("no confident match: no eBay box at all", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await openCard(page, "CPU");
  await expect(page.locator("#spec-card .pd-price .price")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator("#spec-card .ebay-box")).toHaveCount(0);
});

test("part page: eBay box after the dated price", async ({ page }) => {
  await page.goto("/parts/nvidia-geforce-rtx-5070-founders-edition/");
  await expect(page.locator(".price-row")).toContainText(/checked on/);
  await expect(page.locator(".ebay-box")).toContainText(/Also on eBay: \$559\.99/);
  await expect(page.locator('a[href*="ebay.com"]')).toHaveCount(1);
});

test("a tab left open: the listing goes when it is 6 hours old", async ({ page }) => {
  await page.clock.install();
  await page.goto("/parts/nvidia-geforce-rtx-5070-founders-edition/");
  await expect(page.locator(".ebay-box")).toContainText(/Also on eBay: \$559\.99/);
  await page.clock.fastForward("05:30:00"); // it was 20 minutes old when the page opened
  await expect(page.locator(".ebay-box")).toContainText(/\$559\.99/);
  await page.clock.fastForward("00:15:00");
  await expect(page.locator(".ebay-box")).toHaveCount(0);
  await expect(page.locator(".price-row")).toContainText(/checked on/);
});
