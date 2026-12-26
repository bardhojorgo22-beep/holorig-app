/** "Build for me" on a day when prices have expired. eBay answers are mocked. */
import { expect, test } from "@playwright/test";

test("old prices: says how old, shows no total, keeps eBay in its own box, and loads the build", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem("holorig.tour", "done"); localStorage.setItem("holorig-ebay", "1"); });
  await page.route("**/api/prices*", (r) => {
    const ids = new URL(r.request().url()).searchParams.get("ids")!.split(",");
    return r.fulfill({ json: { live: true, pending: [], quotes: Object.fromEntries(ids.map((i) => [i, { amount: 123, url: "https://www.ebay.com/itm/1", at: new Date().toISOString() }])) } });
  });
  await page.goto("/builder/?low=1&today=2027-02-10");
  await page.getByRole("button", { name: /Build for me/ }).click();
  await page.locator(".go").click();
  const res = page.locator(".wiz-result");
  await expect(res).toContainText("Picked with old prices", { timeout: 30_000 });
  await expect(res).toContainText(/last checked between .* days ago/);
  await expect(page.locator(".wiz-total")).toHaveCount(0);
  await expect(res.locator(".ebay-box").first()).toContainText("as of");
  // the only amounts are the budget and the eBay offers in their own boxes
  const amounts = await res.evaluate((el) => { const c = el.cloneNode(true) as HTMLElement; c.querySelectorAll(".ebay-box").forEach((x) => x.remove()); return c.textContent!.match(/\$\d[\d,]*\d(?:\.\d\d)?/g) ?? []; });
  expect(amounts).toEqual(["$2,000"]);
  await page.getByRole("button", { name: /Use this build/ }).click();
  await expect(page.locator("#total-sum")).toHaveText("No total");
  await expect(page.locator("#total-unpriced")).toContainText("unpriced");
});
