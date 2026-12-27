/** The things a tester found inconvenient (27 Dec 2026): the exploded view, memory speed, undo, starting from nothing. */
import { test, expect, openBuilder } from "./fixtures";
import type { Page } from "@playwright/test";

type Hook = { holorig: { build: unknown; view: { settled(): boolean; stage: { camera: { position: { toArray(): number[] } } } } } };
const buildNow = (page: Page) => page.evaluate(() => JSON.stringify((window as unknown as Hook).holorig.build));
const camera = (page: Page) => page.evaluate(() => (window as unknown as Hook).holorig.view.stage.camera.position.toArray().map((n) => Math.round(n)));
const openList = (page: Page, c: string) => page.locator(`#part-list .row[data-cat="${c}"]`).first().click({ position: { x: 60, y: 12 } });
const showFilters = async (page: Page) => { const f = page.locator(".f-toggle"); if (await f.isVisible()) await f.click(); };

test("pulled apart: opening a part keeps every part in view, and the arrows open its list", async ({ page }, info) => {
  await openBuilder(page, "#preset=1440p");
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
  await page.waitForTimeout(1200);
  const shown = page.locator("#labels .label3d[data-shown]");
  const before = await camera(page), n = await shown.count();
  await shown.filter({ hasText: /power supply/i }).click({ position: { x: 12, y: 8 } });
  await expect(page.locator("#spec-card")).toContainText(/power supply/i);
  await page.waitForTimeout(900);
  expect(await camera(page)).toEqual(before);
  expect(await shown.count()).toBe(n);
  await page.keyboard.press("Escape");
  if (info.project.name !== "mobile") {
    await shown.filter({ hasText: /power supply/i }).locator(".sw").click();
    await expect(page.locator(".picker h2")).toHaveText(/Choose power supply/);
    await page.keyboard.press("Escape");
  }
  await expect(page.locator("#explode")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape"); // nothing else open: back together
  await expect(page.locator("#explode")).toHaveAttribute("aria-pressed", "false");
});

test("memory can be filtered by speed and capacity, and the filters are still there next time", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await openList(page, "ram");
  await showFilters(page);
  await page.locator(".picker .unpriced").check({ force: true });
  const chip = (group: string, v: string) => page.locator(`.grp[data-key="${group}"] .fchip[data-v="${v}"]`);
  await chip("speeds", "6000").click();
  await chip("sizes", "32").click();
  const rows = page.locator(".picker .prow");
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  for (const t of await rows.allInnerTexts()) { expect(t).toContain("6000 MT/s"); expect(t).toMatch(/32\s?GB/); }
  await expect(page.locator(".f-toggle")).toHaveText("Filters (2)");
  await page.keyboard.press("Escape");
  await openList(page, "ram");
  await expect(rows).toHaveCount(count);
  await showFilters(page);
  await page.locator(".clear-f").click();
  expect(await rows.count()).toBeGreaterThan(count);
  await expect(page.locator(".fchip[aria-pressed='true']")).toHaveCount(0);
});

test("start empty, follow Next, then undo and redo the whole way", async ({ page }) => {
  await openBuilder(page, "#preset=budget");
  const first = await buildNow(page);
  await expect(page.locator("#undo")).toBeDisabled();
  await expect(page.locator("#next-part")).toBeHidden();
  await page.locator("#start-empty").click();
  await expect(page.locator("#part-list .row.empty").first()).toBeVisible();
  await expect(page.locator("#next-part")).toHaveText("Next: CPU");
  await page.locator("#next-part").click();
  await page.locator(".picker .prow").first().click();
  const picked = await buildNow(page);
  await expect(page.locator("#next-part")).not.toHaveText("Next: CPU");
  await page.locator("#undo").click();
  await page.keyboard.press("Control+z");
  expect(await buildNow(page)).toBe(first);
  await expect(page.locator("#undo")).toBeDisabled();
  await page.locator("#redo").click();
  await page.keyboard.press("Control+Shift+z");
  expect(await buildNow(page)).toBe(picked);
  await expect(page.locator("#redo")).toBeDisabled();
});
