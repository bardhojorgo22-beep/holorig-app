import { expect, test } from "@playwright/test";

// Chrome's "block all cookies" and some embedded pages make every storage call throw.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    for (const k of ["localStorage", "sessionStorage"]) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
  });
});
for (const path of ["/", "/builder/?low=1", "/shop/demo-sq/?low=1", "/for-shops/", "/fit/", "/parts/"]) {
  test(`works without browser storage: ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path);
    if (/builder|demo/.test(path)) {
      await page.waitForFunction(() => document.body.dataset.ready === "1");
      await page.locator("#want-wifi").click();
      await page.locator("#sff-mode").click();
      await expect(page.locator("#total-sum")).toHaveText(/\d/);
    } else await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
}
