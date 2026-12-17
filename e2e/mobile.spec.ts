import { test, expect, openBuilder } from "./fixtures";

test("mobile: builder is usable without horizontal scroll", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.locator('.row[data-cat="gpu"]').scrollIntoViewIfNeeded();
  await page.locator('.row[data-cat="gpu"]').tap();
  const picker = page.locator(".picker");
  await expect(picker).toBeVisible();
  const box = await picker.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await picker.locator(".prow:not(.bad)").nth(1).tap();
  await expect(picker).toHaveCount(0);
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
});

test("mobile: every page renders without horizontal scroll", async ({ page }) => {
  for (const path of ["/", "/about/", "/credits/", "/privacy/", "/guides/", "/guides/how-much-psu-do-i-need/", "/parts/", "/parts/amd-ryzen-7-9800x3d/"]) {
    await page.goto(path);
    await page.waitForLoadState("load");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});
