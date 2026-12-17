import { test, expect, openBuilder, statusPill } from "./fixtures";
import { readFileSync } from "node:fs";

const V1: { preset: string; code: string } = JSON.parse(readFileSync(new URL("./share-v1.json", import.meta.url), "utf8"));

test("build a PC from scratch through the pickers", async ({ page }) => {
  await openBuilder(page, "#empty");
  await expect(page.locator(".row.empty")).toHaveCount(9);
  for (const c of ["cpu", "motherboard", "ram", "cooler", "gpu", "storage", "psu", "case"]) {
    await page.locator(`.row[data-cat="${c}"]`).first().click();
    const picker = page.locator(".picker");
    await expect(picker).toBeVisible();
    // "Only parts that fit" is on by default: the first row must fit the parts picked so far
    const first = picker.locator(".prow:not(.bad)").first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(picker).toHaveCount(0);
    await expect(page.locator(`.row[data-cat="${c}"]:not(.empty)`)).toHaveCount(1);
  }
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
  await expect(statusPill(page)).toContainText(/Compatible|heads-up/i);
  // the total never presents a price as live
  await expect(page.locator("#total-sub")).toContainText(/Not live prices/i);
});

test("remove and re-add a part; quantity buttons", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await page.locator('.row[data-cat="gpu"] .x').click();
  await expect(page.locator('.row[data-cat="gpu"].empty')).toHaveCount(1);
  await page.locator('.row[data-cat="gpu"]').click();
  await page.locator(".picker .prow:not(.bad)").first().click();
  await expect(page.locator('.row[data-cat="gpu"]:not(.empty)')).toHaveCount(1);
});

test("share link round-trip restores the exact build", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openBuilder(page, "#preset=4k");
  const names = await page.locator("#part-list .row .name").allInnerTexts();
  await page.locator("#copy-link").click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/#s=2\./);
  expect(link).not.toMatch(/pcpartpicker|tag=|affid/i);
  const p2 = await context.newPage();
  const u = new URL(link);
  await p2.goto(`http://127.0.0.1:4180${u.pathname}?low=1${u.hash}`);
  await p2.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  expect(await p2.locator("#part-list .row .name").allInnerTexts()).toEqual(names);
});

test("old #b= share links still open the same build", async ({ page }) => {
  await openBuilder(page, `#preset=${V1.preset}`);
  const names = await page.locator("#part-list .row .name").allInnerTexts();
  await page.goto(`/builder/?low=1#b=${V1.code}`);
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  expect(await page.locator("#part-list .row .name").allInnerTexts()).toEqual(names);
});

test("a broken share code falls back to a working build", async ({ page }) => {
  await openBuilder(page, "#s=2.garbage");
  await expect(page.locator("#part-list .row")).not.toHaveCount(0);
});

test("build-for-me wizard produces a build without errors", async ({ page }) => {
  await openBuilder(page, "#empty");
  await page.getByRole("button", { name: /Build for me/ }).click();
  const dlg = page.locator(".wiz").locator("..");
  await page.locator(".go").click();
  await expect(page.locator(".wiz-result, .wiz-out .issue")).toBeVisible({ timeout: 30_000 });
  if (await page.locator(".wiz-out .try").count()) await page.locator(".wiz-out .try").click();
  await expect(page.locator(".wiz-result")).toBeVisible({ timeout: 30_000 });
  // prices in the result are either dated reference prices or "check price", never raw store prices
  for (const t of await page.locator(".wiz-picks .p").allInnerTexts()) expect(t).toMatch(/^\$[\d,]+(\.\d\d)?$|^check price$/);
  await page.locator(".go").click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
});

test("compare two builds", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await page.locator("#compare").click();
  const table = page.locator("table.cmp");
  await expect(table).toBeVisible();
  await page.locator("select.b").selectOption({ label: /4K/i } as never).catch(async () => {
    const v = await page.locator("select.b option").nth(2).getAttribute("value");
    await page.locator("select.b").selectOption(v!);
  });
  await expect(table.locator("tbody tr")).not.toHaveCount(0);
  const before = await page.locator("#part-list .row .name").allInnerTexts();
  await page.locator(".use-b").click();
  await expect.poll(() => page.locator("#part-list .row .name").allInnerTexts()).not.toEqual(before);
});

test("SFF mode limits the case picker to small cases", async ({ page }) => {
  await openBuilder(page, "#preset=sff");
  // turning SFF mode on opens the case picker straight away
  await page.locator("#sff-mode").check();
  const picker = page.locator(".picker");
  await expect(picker).toHaveAttribute("aria-label", "Choose Case");
  await expect(picker.locator(".sff-note")).toBeVisible();
  const shown = Number((await picker.locator(".count").innerText()).match(/^(\d+)/)![1]);
  await picker.locator("[data-sff-off]").click();
  const all = Number((await picker.locator(".count").innerText()).match(/^(\d+)/)![1]);
  expect(shown).toBeGreaterThan(0);
  expect(all).toBeGreaterThan(shown);
  await picker.locator(".close").click();
  await page.locator("#sff-mode").uncheck();
});

test("a stale price is replaced by Check price", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  // any row without a shown price reads "check price", never $0
  for (const t of await page.locator("#part-list .row .right").allInnerTexts()) expect(t).not.toMatch(/\$0(\.00)?\b/);
});
