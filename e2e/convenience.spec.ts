/** The things a tester found inconvenient (27 Dec 2026): the exploded view, memory speed, undo, starting from nothing. */
import { test, expect, openBuilder, openFlat } from "./fixtures";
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
    await expect(page.locator(".picker h2")).toHaveText("Choose a power supply");
    await page.keyboard.press("Escape");
  }
  await expect(page.locator("#explode")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape"); // nothing else open: back together
  await expect(page.locator("#explode")).toHaveAttribute("aria-pressed", "false");
});

test("memory can be filtered by speed and capacity, and the filters are still there next time", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  await openList(page, "ram");
  await showFilters(page);
  await page.locator(".picker .unpriced").check({ force: true });
  const chip = (group: string, v: string) => page.locator(`.grp[data-key="${group}"] .fchip[data-v="${v}"]`);
  await chip("speeds", "6000").click();
  await chip("sizes", "32").click();
  const rows = page.locator(".picker .prow");
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  for (const t of await rows.allTextContents()) { expect(t).toContain("6000 MT/s"); expect(t).toMatch(/32\s?GB/); } // textContent: rows out of view aren't drawn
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
  await openFlat(page, "#preset=budget");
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

test("Next leads all the way to a PC that works, and the count goes down with every pick", async ({ page }) => {
  await openFlat(page, "#preset=budget");
  await page.locator("#start-empty").click();
  const next = page.locator("#next-part"), pill = page.locator("#status-pill");
  let left = Number((await pill.innerText()).match(/\d+/)![0]);
  for (let i = 0; i < 9 && (await next.isVisible()); i++) {
    await next.click();
    await page.locator(".picker .prow").first().click();
    await page.waitForTimeout(200);
    const now = Number((await pill.innerText()).match(/(\d+) parts? to go/)?.[1] ?? 0);
    expect(now).toBeLessThan(left);
    left = now;
  }
  await expect(next).toBeHidden();
  await expect(pill).toContainText(/Compatible|heads-up/); // the first board in the list may need a BIOS update for the first CPU: worth saying, not a problem
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
});

test("Start empty puts the PC back together, with no labels, and forgets the filters", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await openList(page, "ram");
  await showFilters(page);
  await page.locator('.grp[data-key="memory"] .fchip', { hasText: "DDR4" }).click();
  await page.keyboard.press("Escape");
  await page.locator("#explode").click();
  await page.waitForTimeout(800);
  await page.locator("#start-empty").click();
  await expect(page.locator("#explode")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#explode")).toBeDisabled();
  await expect(page.locator("#labels .label3d[data-shown]")).toHaveCount(0);
  await expect(page.locator("#power-txt")).toBeHidden();
  await openList(page, "ram");
  await expect(page.locator(".fchip[aria-pressed='true']")).toHaveCount(0);
});

test("memory that doesn't fit: putting the old memory back comes first", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const first = await buildNow(page);
  await openList(page, "ram");
  await showFilters(page);
  await page.locator('.grp[data-key="memory"] .fchip', { hasText: "DDR4" }).click();
  await page.locator(".picker .prow").first().click();
  const bar = page.locator("#fix-bar");
  await expect(bar.locator(".btn").first()).toContainText("Put back my old memory");
  await expect(bar).toContainText("Change the CPU and motherboard instead");
  await bar.locator(".btn").first().click();
  expect(await buildNow(page)).toBe(first);
  await expect(page.locator("#status-pill")).toContainText("Compatible");
});

test("a shop in Albanian: every label stays inside the 3D view", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.goto("/shop/demo-sq/");
  await page.waitForFunction(() => document.body.dataset.ready === "1");
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
  await page.waitForTimeout(600);
  const out = await page.evaluate(() => { const s = document.querySelector("#labels")!.getBoundingClientRect(); return [...document.querySelectorAll("#labels .label3d[data-shown]")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > s.right + 0.5 || r.left < s.left - 0.5; }).map((e) => e.textContent); });
  expect(out).toEqual([]);
});

test("a CPU without graphics (Ryzen 5 5500F): the count drops, and Next asks for a graphics card before the end", async ({ page }) => {
  await openFlat(page, "#preset=budget");
  await page.locator("#start-empty").click();
  const next = page.locator("#next-part"), pill = page.locator("#status-pill"), asked: string[] = [];
  await expect(pill).toHaveText(/8 parts to go/);
  await next.click();
  await page.locator(".picker .prow", { hasText: "5500F" }).first().click();
  await expect(pill).toHaveText(/6 parts to go/); // its cooler is in the box
  for (let i = 0; i < 8 && (await next.isVisible()); i++) {
    asked.push(await next.innerText());
    await next.click();
    await page.locator(".picker .prow").first().click();
    await page.waitForTimeout(200);
    await expect(pill).not.toContainText("problem");
  }
  expect(asked).toContain("Next: graphics card");
  await expect(pill).toContainText("Compatible");
});

test("memory that doesn't fit, with no old memory to go back to: memory that fits comes first", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const row = page.locator('#part-list .row[data-cat="ram"]').first();
  await row.hover();
  await row.locator(".x").click();
  await openList(page, "ram");
  await showFilters(page);
  await page.locator('.grp[data-key="memory"] .fchip', { hasText: "DDR4" }).click();
  await page.locator(".picker .prow").first().click();
  const fix = page.locator("#fix-bar .btn").first();
  await expect(fix).toContainText("Use memory that fits");
  await fix.click();
  await expect(row).toContainText("DDR5");
  await expect(page.locator("#status-pill")).toContainText("Compatible");
});

test("a starter build also forgets the filters", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  await openList(page, "ram");
  await showFilters(page);
  await page.locator('.grp[data-key="memory"] .fchip', { hasText: "DDR4" }).click();
  await page.keyboard.press("Escape");
  await page.locator("[data-preset=budget]").click();
  await openList(page, "ram");
  await expect(page.locator(".fchip[aria-pressed='true']")).toHaveCount(0);
});
