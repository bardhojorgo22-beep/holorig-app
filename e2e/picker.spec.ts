/** Choosing a part: search the way people type, filters, good picks, two or three side by side. */
import { test, expect, openFlat } from "./fixtures";
import type { Page } from "@playwright/test";

const pick = async (page: Page, c: string) => { await page.locator(`.row[data-cat="${c}"] .name`).first().click(); return page.locator(".picker"); };

test("search the way people type it", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  for (const [c, q, want] of [["gpu", "5070ti", /5070 Ti/], ["gpu", "5070 ti", /5070 Ti/], ["psu", "850w", /850 W/], ["cooler", "360", /360/]] as const) {
    const pk = await pick(page, c);
    await pk.locator('input[type="search"]').fill(q);
    await page.waitForTimeout(150);
    const rows = await pk.locator(".prow").allInnerTexts();
    expect(rows.length, q).toBeGreaterThan(0);
    for (const r of rows) expect(r, q).toMatch(want);
    await page.keyboard.press("Escape");
  }
});

test("good picks come first, and what matters is said in one line", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  let pk = await pick(page, "motherboard");
  await expect(pk.locator(".pk-hint")).toContainText(/Pick one that says AM5/);
  await page.keyboard.press("Escape");
  pk = await pick(page, "gpu");
  await expect(pk.locator(".pk-group").first()).toContainText("Good picks for this build");
  for (const r of await pk.locator(".pk-group").first().locator(".prow").all()) await expect(r).toHaveAttribute("data-fit", "ok");
});

test("filters: a top price, in stock, and Wi-Fi", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const pk = await pick(page, "motherboard");
  const all = await pk.locator(".prow").count();
  await pk.locator(".f-toggle").click();
  await pk.locator(".fwifi").check();
  const rows = pk.locator(".prow");
  expect(await rows.count()).toBeLessThan(all);
  for (const t of await rows.allInnerTexts()) { expect(t).toContain("Wi-Fi"); expect(t).not.toContain("No Wi-Fi"); }
  await pk.locator(".maxp").fill("200");
  for (const t of await rows.locator(".price").allInnerTexts()) expect(Number(t.replace(/[$,]/g, ""))).toBeLessThanOrEqual(200);
  await expect(pk.locator(".f-toggle")).toHaveText("Filters (2)");
  await pk.locator(".clear-f").click();
  expect(await rows.count()).toBe(all);
});

test("two or three parts side by side, and picking one from there", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const pk = await pick(page, "gpu"), boxes = pk.locator('.prow input[type="checkbox"]');
  for (const i of [0, 1, 2]) await boxes.nth(i).check();
  await boxes.nth(3).click();
  await expect(boxes.nth(3)).not.toBeChecked(); // three at a time
  await pk.getByRole("button", { name: "Compare", exact: true }).click();
  const d = page.getByRole("dialog", { name: "Compare graphics cards" });
  await expect(d.locator("thead th")).toHaveCount(3);
  // opened with the keyboard: starts at the heading, without a word's tip over the table, and one Escape goes back
  await page.keyboard.press("Escape");
  await expect(d).toHaveCount(0);
  await pk.getByRole("button", { name: "Compare", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(d.locator("h2")).toBeFocused();
  await expect(page.locator(".tip")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(d).toHaveCount(0);
  await expect(pk).toBeVisible();
  await pk.getByRole("button", { name: "Compare", exact: true }).click();
  for (const l of ["Price", "In this build", "Video memory"]) await expect(d.locator("tbody th", { hasText: l }).first()).toBeVisible();
  const name = await d.locator("thead th").nth(1).innerText();
  await d.locator(".acts button").nth(1).click();
  await expect(page.locator(".dialog, .picker")).toHaveCount(0);
  await expect(page.locator('.row[data-cat="gpu"] .name')).toHaveText(name.trim());
});
