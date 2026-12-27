import { expect, test } from "@playwright/test";

const ready = () => document.body.dataset.ready === "1";
const ONLY = "gpu"; // a category with shop-only parts

// The shop version must not change the free builder.
test("the free builder has only the site's parts, and no shop buttons", async ({ page }) => {
  await page.goto("/builder/?low=1");
  await page.waitForFunction(ready);
  await expect(page.locator("#shop-data, #shop-parts, .send, .extras, .demo-tag")).toHaveCount(0);
  await expect(page.locator(".site-header .brand")).toContainText("HoloRig");
  await expect(page.locator("#export")).toHaveCount(1);
  await page.locator(`.row[data-cat="${ONLY}"]`).click();
  await expect(page.locator(".prow").first()).toBeVisible();
  await expect(page.locator(".prow", { hasText: /RTX 4060|RTX 3060|RX 6600/ })).toHaveCount(0);
});

// A computer without a graphics chip: a shop's page picks the light 3D by itself, the free builder stays as it was.
for (const [path, label] of [["/shop/demo/", "Full graphics"], ["/builder/", "Low graphics"]]) {
  test(`without a graphics chip: ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      const real = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (p: number) { return p === 0x9246 ? "Google SwiftShader" : real.call(this, p); };
    });
    await page.goto(path);
    await page.waitForFunction(ready);
    await expect(page.locator("#low-toggle")).toHaveText(label);
  });
}
