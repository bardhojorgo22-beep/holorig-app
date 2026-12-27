import { expect, test } from "@playwright/test";

// A computer without a working graphics driver draws 3D on the processor: the page picks the light version by itself.
for (const gpu of ["Google SwiftShader", "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)"]) {
  test(`graphics level for ${gpu}`, async ({ page }) => {
    await page.addInitScript((name) => {
      const real = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (p: number) { return p === 0x9246 ? name : real.call(this, p); };
    }, gpu);
    await page.goto("/builder/");
    await page.waitForFunction(() => document.body.dataset.ready === "1");
    const light = /SwiftShader/.test(gpu);
    await expect(page.locator("#low-toggle")).toHaveText(light ? "Full graphics" : "Low graphics");
    expect(await page.evaluate(() => document.body.classList.contains("low"))).toBe(light);
    if (!light) return;
    await page.locator("#low-toggle").click(); // the visitor's own choice wins
    await page.waitForURL(/low=0/);
    await page.waitForFunction(() => document.body.dataset.ready === "1");
    await expect(page.locator("#low-toggle")).toHaveText("Low graphics");
  });
}
