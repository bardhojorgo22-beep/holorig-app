/** The calmer builder: beginner mode on first visit, one verdict line, speed words, don't-forget row, no-3D picture. */
import { expect, test } from "@playwright/test";

test("a first visit starts in beginner mode, and turning it off sticks", async ({ page }) => {
  await page.goto("/builder/?low=1");
  await expect(page.locator("#beginner")).toBeChecked();
  await page.locator("#beginner").evaluate((e: HTMLInputElement) => e.click());
  await page.reload();
  await expect(page.locator("#beginner")).not.toBeChecked();
});

test("the verdict reads the same on the 3D view and above the list, and the row chips add up to it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.goto("/builder/?low=1");
  for (const name of ["Budget", "1080p gaming", "4K gaming", "Creator"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const verdict = (await page.locator(".verdict").innerText()).trim();
    expect((await page.locator("#status-pill").innerText()).trim()).toBe(verdict);
    const said = Number(/(\d+) heads-up/.exec(verdict)?.[1] ?? 0);
    const chips = await page.locator(".row .chip.warn").allInnerTexts();
    expect(chips.reduce((n, t) => n + Number(/^\d+/.exec(t)?.[0] ?? 1), 0), name).toBe(said);
    await expect(page.locator("#issues .issue.info")).toHaveCount(0);
  }
  await expect(page.locator(".chip.speed").first()).toBeVisible();
  await page.locator(".forget summary").click();
  await expect(page.locator(".forget")).toContainText("licence");
});

test("without 3D there is a labelled picture and the builder still works", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("holorig.tour", "done");
    const g = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : (g as any).call(this, t, ...a); } as any;
  });
  await page.goto("/builder/");
  await expect(page.locator(".skeleton.picture img")).toBeVisible();
  expect(await page.locator(".skeleton.picture img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".skeleton .txt")).toContainText("picture");
  await page.getByRole("button", { name: "Budget", exact: true }).click();
  await expect(page.locator("#part-list")).toContainText("5600X");
});

test("a card the power supply is too small for: one tap swaps the power supply, and Undo puts it back", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.goto("/builder/?low=1");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 40_000 });
  await page.locator('.row[data-cat="gpu"]').click();
  await page.locator(".prow").filter({ hasText: "RTX 5080 Founders" }).first().click();
  await expect(page.locator("#fix-bar.warn")).toBeVisible();
  await page.getByRole("button", { name: "Swap the power supply" }).click();
  await expect(page.locator(".verdict")).toHaveText(/^\s*Compatible\s*$/);
  await expect(page.locator('.row[data-cat="gpu"]')).toContainText("RTX 5080");
  await page.locator("#fix-bar").getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('.row[data-cat="psu"]')).toContainText("RM750e");
});
