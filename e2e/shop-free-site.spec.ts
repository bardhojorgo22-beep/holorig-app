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

test("the free pages never mention the shop version", async ({ request }) => {
  for (const path of ["/", "/builder/", "/parts/", "/builds/", "/guides/", "/about/", "/credits/", "/privacy/", "/404.html"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/for-shops|\/shop\/|for (PC )?shops|your shop/i);
  }
});
