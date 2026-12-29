/** From the guide to the builder: the PC the guide already shows stays as it stands, it isn't taken apart and rebuilt. */
import { test, expect, openBuilder } from "./fixtures";

type Rig = { holorig: { build: { gpu: string | null }; view: { settled(): boolean; rig: { popping(): boolean; rb: { gpu: { id: string } | null } } } } };

test("'Open it in 3D' leaves every part in its place", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1100, height: 700 }); // drawn by the processor here: fewer pixels
  await openBuilder(page, "#guide=gaming-1080,1000");
  const go = page.locator(".dialog.guide .go");
  await expect(go).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => !(window as unknown as Rig).holorig.view.rig.popping(), null, { timeout: 90_000 });
  const moved = await page.evaluate(async () => {
    const h = (window as unknown as Rig).holorig;
    (document.querySelector(".dialog.guide .go") as HTMLElement).click();
    let moved = h.view.rig.popping();
    const end = performance.now() + 1500;
    while (performance.now() < end) { await new Promise((r) => setTimeout(r, 50)); moved ||= h.view.rig.popping(); }
    return moved;
  });
  expect(moved).toBe(false);
  await expect(page.locator(".dialog")).toHaveCount(0);
  const s = await page.evaluate(() => { const h = (window as unknown as Rig).holorig; return [h.view.rig.rb.gpu?.id, h.build.gpu]; });
  expect(s[0]).toBe(s[1]);
  await expect(page.locator("#budget")).toContainText("your $1,000");
});
