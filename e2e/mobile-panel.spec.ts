/** Phones: the part panel is a bottom sheet; the 3D view above it stays visible. */
import { test, expect, openBuilder } from "./fixtures";

test("mobile: part panel is a bottom sheet under a visible 3D view", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  if ((await page.locator("#explode").getAttribute("aria-pressed")) !== "true") await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as { holorig: { view: { settled(): boolean } } }).holorig.view.settled(), null, { timeout: 60_000 });
  await page.locator("#labels .label3d[data-shown]").first().click();
  const card = page.locator("#spec-card");
  await expect(card).toBeVisible();
  await page.waitForTimeout(350);
  const vh = page.viewportSize()!.height;
  const r = await card.evaluate((e) => e.getBoundingClientRect().toJSON());
  expect(Math.round(r.bottom)).toBeGreaterThanOrEqual(vh - 1); // docked to the bottom
  expect(r.top).toBeGreaterThan(vh * 0.45); // about half the screen at most
  // the 3D view is still on screen above the sheet
  const st = await page.locator(".stage").evaluate((e) => e.getBoundingClientRect().toJSON());
  expect(st.top).toBeLessThan(r.top);
  expect(st.bottom).toBeGreaterThan(100);
  await expect(card.locator(".back")).toBeVisible();
  await card.locator(".close").click();
  await expect(card).toBeHidden();
});
