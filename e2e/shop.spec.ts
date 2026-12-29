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

test("an unclear product can be explained, and an incomplete list says what is missing", async ({ page }) => {
  await page.goto("/for-shops/");
  await page.locator("#try-list").fill("Ryzen 7 9800X3D BOX;52.000\nGeForce RTX 5070 Ti;95.000");
  await page.locator("#try-form details summary").click();
  await page.locator("#try-currency").selectOption("ALL");
  await page.locator('#try-form button[type="submit"]').click();
  await expect(page.locator("#try-out h3")).toHaveText("We recognised 1 of 2 products");
  await page.locator(".try-ask select").selectOption({ index: 1 });
  await expect(page.locator("#try-out h3")).toHaveText("We recognised 2 of 2 products");
  await expect(page.locator("#try-out")).toContainText("95,000 L");
  await expect(page.locator(".try-bad")).toContainText("motherboard");
  await expect(page.locator("#try-out a.primary")).toHaveCount(0);
});

for (const width of [320, 390, 1280]) {
  test(`shop pages don't scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/for-shops/", "/for-shops/sq/", "/shop/demo/?low=1"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
}

test("a shop in Albanian: page, budget helper and order", async ({ page }) => {
  await page.goto("/shop/demo-sq/?low=1");
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "sq");
  await expect(page.locator("#status-pill")).toHaveText("Përputhen");
  await expect(page.locator(".send")).toHaveText("Dërgo te Dyqani Demo");
  await expect(page.locator("#total-sum")).toHaveText(/^[\d,]+ L$/);
  await page.locator(".send").click();
  await expect(page.locator(".dialog textarea")).toHaveValue(/^Përshëndetje Dyqani Demo, dua këtë PC:[\s\S]*Karta grafike: [\s\S]*Totali: /);
});

test("the Albanian page makes a builder from a list with a stock column", async ({ page }) => {
  await page.goto("/for-shops/sq/");
  await page.locator("#try-example").click();
  await expect(page.locator("#try-out h3")).toHaveText(/^Njohëm \d+ nga \d+ produkte$/);
  const rows = (await page.locator("#example-list").textContent())!.trim().split("\n").map((l, i) => `${l}\t${i % 5}`);
  await page.locator("#try-list").fill(["Produkti\tÇmimi\tGjendja", ...rows].join("\n"));
  await page.locator("#try-form button[type=submit]").click();
  await expect(page.locator("#try-out details").first()).toContainText("s'ka gjendje");
  await page.locator("#try-out a.primary").click();
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "sq");
  await expect(page.locator("#total-sum")).toHaveText(/^\d{2,3},\d{3} L$/);
});

test("a customer's PC prints as a one-page offer, without the rest of the page", async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { document.body.dataset.printed = "1"; }; });
  await page.goto("/shop/demo-sq/?low=1#preset=1440p");
  await ready(page);
  const total = (await page.locator("#total-sum").textContent())!;
  await page.locator(".send").click();
  await page.locator(".dialog .print").click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "1");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#offer h1")).toHaveText("Dyqani Demo");
  await expect(page.locator("#offer tfoot")).toContainText(total);
  await expect(page.locator("#offer .when")).not.toContainText(/[A-Z][a-z]{2} \d+, /);
  await expect(page.locator("#offer tbody tr")).toHaveCount(8);
  await expect(page.locator("#offer img")).toBeVisible();
  await expect(page.locator(".site-header")).toBeHidden();
  await expect(page.locator(".dialog")).toBeHidden();
});

for (const [what, rows, first] of [["uses the prices in the shop's sheet", 999, 41_000], ["keeps the saved prices when the sheet is cut short", 3, 39_000]] as const) {
  test(`a shop page ${what}`, async ({ page }) => {
    await page.route("**/shop/demo-sq/?low=1", async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace('"id":"demo-sq"', '"id":"demo-sq","live":true') }); });
    let asked = "";
    await page.route("**/api/shop-prices*", async (r) => {
      asked = r.request().url();
      const saved = await (await page.request.get("/shop/demo-sq/")).text();
      const parts = JSON.parse(/id="shop-data">([\s\S]*?)<\/script>/.exec(saved)![1]).parts as Record<string, { price: number }>;
      await r.fulfill({ contentType: "text/csv", body: ["Produkti,Cmimi", ...Object.entries(parts).slice(0, rows).map(([id, p]) => `${id},${id === "amd-ryzen-7-7800x3d" ? 41000 : p.price}`)].join("\n") });
    });
    await page.goto("/shop/demo-sq/?low=1#preset=1440p");
    await ready(page);
    expect(asked).toContain("shop=demo-sq");
    await page.locator(".send").click();
    await expect(page.locator(".dialog textarea")).toHaveValue(new RegExp(`7800X3D \\(${first.toLocaleString("en-US")} L\\)`));
  });
}

test("a demo link opens the shop's prices in another browser, marked as a demo", async ({ page, browser, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/for-shops/sq/");
  await page.locator("#try-name").fill("Dyqani Test");
  await page.locator("#try-form details summary").click();
  await page.locator("#try-phone").fill("355690000000");
  await page.locator("#try-example").click();
  await page.locator("[data-link]").click();
  await expect(page.locator("[data-link]")).toHaveText("U kopjua");
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link.length).toBeLessThan(4000);
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await other.waitForURL("**/shop/try/**");
  await ready(other);
  await expect(other.locator(".site-header .brand")).toHaveText("Dyqani Test");
  await expect(other.locator(".demo-tag")).toBeVisible();
  await expect(other.locator("#total-sum")).toContainText("L");
  await other.locator(".send").click();
  await expect(other.locator(".dialog textarea")).toHaveValue(/Dyqani Test/);
  await expect(other.locator(".dialog textarea")).not.toHaveValue(/https?:/);
  await expect(other.locator('.dialog a[href*="wa.me"]')).toHaveCount(0);
  await expect(other.locator("#copy-link")).toBeHidden();
  await other.goto("/for-shops/#demo=broken");
  await expect(other.locator("#try-out .try-bad")).toContainText("isn't complete");
});

test("extras count in the total, the order and the offer", async ({ page }) => {
  await page.goto("/shop/demo-sq/?low=1");
  await ready(page);
  const total = async () => Number((await page.locator("#total-sum").textContent())!.replace(/\D/g, ""));
  const before = await total();
  await page.locator(".extras label", { hasText: "Montimi" }).click();
  expect(await total()).toBe(before + 3000);
  await page.locator(".send").click();
  const text = page.locator(".dialog textarea");
  await expect(text).toHaveValue(/- Shtesë: Montimi dhe testimi \(3,000 L\)/);
  await expect(text).toHaveValue(new RegExp(`Totali: ${(before + 3000).toLocaleString("en-US")} L`));
});

test("a shop owner offers something we don't know as an extra", async ({ page }) => {
  await page.goto("/for-shops/");
  await page.locator("#try-example").click();
  await expect(page.locator("#try-out h3")).toBeVisible();
  await page.locator("#try-list").evaluate((e: HTMLTextAreaElement) => { e.value += "\nOffice <b>chair</b>\t99.50"; });
  await page.locator('#try-form button[type="submit"]').click();
  await page.locator(".try-unknown summary").click();
  await page.locator(".try-extra").click();
  await expect(page.locator(".try-extra input")).toBeChecked();
  await page.locator("#try-out a.primary").click();
  await ready(page);
  await expect(page.locator(".extras label")).toHaveText(["Office <b>chair</b>$99.50"]);
});

test("a shop's link previews as that shop, in its language", async ({ request }) => {
  const sq = await (await request.get("/shop/demo-sq/")).text();
  expect(sq).toContain('property="og:title" content="Ndërto PC-në tënde në 3D | Dyqani Demo"');
  expect(sq).toContain('property="og:site_name" content="Dyqani Demo"');
  expect(sq).not.toContain("dated reference prices");
  expect(await (await request.get("/shop/demo/")).text()).toContain('property="og:title" content="Build your PC in 3D | Demo PC Shop"');
});
