/**
 * The part panel is a drawer over the right sidebar (a bottom sheet on phones): it never covers the 3D view, has a
 * clear structure (header, price, other stores, "In this build", specs collapsed), and closes with Back, ✕ or Esc.
 */
import type { Page } from "@playwright/test";
import { test, expect, openBuilder } from "./fixtures";

async function openCard(page: Page, label: string) {
  if ((await page.locator("#explode").getAttribute("aria-pressed")) !== "true") await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as { holorig: { view: { settled(): boolean } } }).holorig.view.settled(), null, { timeout: 60_000 });
  await page.locator("#labels .label3d[data-shown]", { hasText: label }).first().click();
  await expect(page.locator("#spec-card")).toBeVisible();
  await page.waitForTimeout(350); // slide-in
}

const box = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });

for (const size of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
  test(`desktop ${size.width}x${size.height}: the panel sits over the sidebar, not the 3D view`, async ({ page }) => {
    await page.setViewportSize(size);
    await openBuilder(page, "#preset=1440p");
    await openCard(page, "Graphics card");
    const [card, side, stage] = [await box(page, "#spec-card"), await box(page, ".side"), await box(page, ".stage")];
    expect(Math.abs(card.x - side.x)).toBeLessThan(2);
    expect(Math.abs(card.w - side.w)).toBeLessThan(2);
    expect(card.x).toBeGreaterThanOrEqual(stage.x + stage.w - 1); // no overlap with the stage
    // structure: header, one-line summary, price with its date and store button, fit bars, specs collapsed
    const c = page.locator("#spec-card");
    await expect(c.locator("h3")).toContainText("RTX 5070");
    await expect(c.locator(".pd-sum")).toContainText(/GeForce RTX 5070 with 12 GB, \d+ mm long/);
    await expect(c.locator(".pd-price .checked")).toContainText(/^Checked \w{3} \d{1,2}, \d{4} at /);
    await expect(c.locator(".pd-buy")).toContainText(/View at /);
    await expect(c.locator(".pd-fit .fit-list li").first()).toContainText(/Graphics card length/);
    await expect(c.locator(".pd-specs")).not.toHaveAttribute("open", "");
    await expect(c.locator(".spec-table")).toBeHidden();
    await c.locator(".pd-specs summary").click();
    await expect(c.locator(".spec-table")).toBeVisible();
    // the 3D view still takes clicks while the panel is open: another label switches the panel
    await page.locator("#labels .label3d[data-shown]", { hasText: "Power supply" }).first().click();
    await expect(c.locator("h3")).toContainText(/RM750e/);
    await expect(c.locator(".pd-fit")).toContainText(/Estimated load/);
    // Esc, Back and ✕ all close it
    await page.keyboard.press("Escape");
    await expect(c).toBeHidden();
    await openCard(page, "Graphics card");
    await c.locator(".back").click();
    await expect(c).toBeHidden();
  });
}

test("'Some specs unverified' replaces the bare 'Unconfirmed' badge and explains itself", async ({ page }) => {
  await openBuilder(page, "#preset=sff-value");
  const chip = page.locator(".row .chip.unconf").first();
  if (await chip.count()) {
    await expect(chip).toHaveText("Some specs unverified");
    await expect(chip).toHaveAttribute("title", /maker's own page didn't confirm/);
  }
  await expect(page.getByText(/^Unconfirmed$/)).toHaveCount(0);
});
