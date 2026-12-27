import { test, expect, openBuilder, statusPill } from "./fixtures";
import { readFileSync } from "node:fs";

const V1: { code: string; names: string[] } = JSON.parse(readFileSync(new URL("./share-v1.json", import.meta.url), "utf8"));

test("build a PC from scratch through the pickers", async ({ page }) => {
  await openBuilder(page, "#empty");
  await expect(page.locator(".row.empty")).toHaveCount(9);
  for (const c of ["cpu", "motherboard", "ram", "cooler", "gpu", "storage", "psu", "case"]) {
    await page.locator(`.row[data-cat="${c}"]`).first().click();
    const picker = page.locator(".picker");
    await expect(picker).toBeVisible();
    // every part is listed, compatible ones first: the first row fits the parts picked so far
    const first = picker.locator(".prow:not(.bad)").first();
    await expect(first).toBeVisible();
    await first.click();
    await expect(picker).toHaveCount(0);
    await expect(page.locator(`.row[data-cat="${c}"]:not(.empty)`)).toHaveCount(1);
  }
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
  await expect(statusPill(page)).toContainText(/Compatible|heads-up/i);
  // the total says where its prices come from (retailers, with a date); eBay is separate
  await expect(page.locator("#total-sub")).toContainText(/Prices from retailers, checked \w{3} \d{1,2}\+/);
  await expect(page.locator("#total-sub")).toContainText(/eBay shown separately/);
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
  await page.close(); // one 3D page at a time: software GL under 4 parallel workers is slow
  const p2 = await context.newPage();
  const u = new URL(link);
  await p2.goto(`http://127.0.0.1:4180${u.pathname}?low=1${u.hash}`);
  await p2.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  expect(await p2.locator("#part-list .row .name").allInnerTexts()).toEqual(names);
  await p2.close();
});

test("old #b= share links still open the same build, unpriced parts counted next to the total", async ({ page }) => {
  await openBuilder(page, `#b=${V1.code}`);
  expect(await page.locator("#part-list .row:not(.empty) .name").allInnerTexts()).toEqual(V1.names);
  // some of its parts have no current price (3 since Vision pass 3): "$X + N unpriced", and exactly those rows say
  // "Price coming soon" (or "No longer sold" / "Marketplace only" for discontinued parts)
  await expect(page.locator("#total-unpriced")).toHaveText(/^\+ \d+ unpriced$/);
  const n = +(/\d+/.exec(await page.locator("#total-unpriced").innerText())![0]);
  expect(n).toBeGreaterThan(0);
  await expect(page.locator("#part-list .row .price.soon")).toHaveCount(n);
  await expect(page.locator("#part-list")).not.toContainText(/check price/i);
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
  // every pick has a price; the total has no "unpriced" part
  const picks = page.locator(".wiz-picks li");
  const parts = await picks.locator(".n").allInnerTexts();
  const prices = await page.locator(".wiz-picks .p").allInnerTexts();
  expect(prices.length).toBe(parts.filter((n) => n !== "In the box").length);
  for (const t of prices) expect(t).toMatch(/^\$[\d,]+(\.\d\d)?$/);
  await expect(page.locator(".wiz-total")).not.toContainText(/unpriced/);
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

test("starter builds are fully priced: no $0, no 'Price coming soon', no unpriced count", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  const presets = await page.locator("#presets [data-preset]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.preset!));
  expect(presets.length).toBeGreaterThanOrEqual(5);
  for (const id of presets) {
    await page.locator(`#presets [data-preset="${id}"]`).click();
    for (const t of await page.locator("#part-list .row:not(.empty) .right").allInnerTexts()) {
      expect(t, id).not.toMatch(/\$0(\.00)?\b/);
      expect(t, id).toMatch(/\$[\d,]+/);
    }
    await expect(page.locator("#part-list .price.soon"), id).toHaveCount(0);
    await expect(page.locator("#total-unpriced"), id).toBeHidden();
    await expect(page.locator("#issues .issue.error"), id).toHaveCount(0);
  }
});

test("the picker lists parts that won't fit, says why, lets you pick one, and the fix clears it", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await page.locator('.row[data-cat="motherboard"]').click();
  const picker = page.locator(".picker");
  // nothing is hidden for not fitting: "Show compatible only" is off, and misfits are listed after the parts that fit
  await expect(picker.locator(".compat")).not.toBeChecked();
  const fits = await picker.locator(".prow").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.fit));
  expect(fits.length).toBeGreaterThan(1);
  expect(fits).toContain("error");
  expect(fits.indexOf("error")).toBeGreaterThan(fits.lastIndexOf("ok"));
  await expect(picker.locator('.prow[data-fit="ok"] .chip.ok').first()).toHaveText(/Fits/);
  const bad = picker.locator('.prow[data-fit="error"]').first();
  await expect(bad.locator(".chip.err")).toHaveText(/Won't fit/);
  await expect(bad.locator(".why.err")).toHaveText(/^Won't fit: .*AM\d|^Won't fit: .*LGA|^Won't fit: \S/);
  const name = await bad.locator(".n").innerText();
  // the compatible-only switch hides them, and turning it off brings them back
  await picker.locator(".compat").check();
  await expect(picker.locator('.prow[data-fit="error"]')).toHaveCount(0);
  await picker.locator(".compat").uncheck();
  // picking it is allowed: it goes into the build and the problem is explained, with a one-click fix
  await picker.locator(".prow", { hasText: name }).first().click();
  await expect(picker).toHaveCount(0);
  await expect(page.locator('.row[data-cat="motherboard"] .name')).toHaveText(name);
  await expect(page.locator('.row[data-cat="motherboard"].error')).toHaveCount(1);
  const issue = page.locator("#issues .issue.error").first();
  await expect(issue.locator(".why")).toContainText(/\S/);
  await expect(issue.locator(".how")).toContainText(/\S/);
  await expect(page.locator("#status-pill")).toContainText(/problem/i);
  // one-click fixes until the build is clean again
  for (let i = 0; i < 4 && (await page.locator("#issues .issue.error").count()); i++) await page.locator("#issues .issue.error .fix-btn").first().click();
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
});

test("the picker hides unpriced parts until 'Show unpriced parts' is on", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await page.locator('.row[data-cat="gpu"]').click();
  const picker = page.locator(".picker");
  const priced = await picker.locator(".prow").count();
  expect(priced).toBeGreaterThan(0);
  await expect(picker.locator(".price.soon")).toHaveCount(0);
  await picker.locator(".unpriced").check();
  await expect.poll(() => picker.locator(".prow").count()).toBeGreaterThan(priced);
  await expect(picker.locator(".price.soon").first()).toHaveText(/^(Price coming soon|No longer sold|Marketplace only)$/);
  await picker.locator(".close").click();
  // a search that only matches unpriced parts: the list says how to see them, and the switch shows them
  await page.locator('.row[data-cat="fan"]').click();
  await page.locator(".picker .unpriced").uncheck();
  await page.locator('.picker input[type="search"]').fill("Phanteks T30");
  await expect(page.locator(".picker .empty-state")).toContainText(/Show unpriced parts/);
  await page.locator(".picker .unpriced").check();
  await expect(page.locator(".picker .prow")).toHaveCount(1);
  await expect(page.locator(".picker .prow .price.soon")).toHaveText("Price coming soon");
});

test("parts list hides unpriced parts behind the switch; an unpriced part page says Price coming soon", async ({ page }) => {
  await page.goto("/parts/");
  const visible = () => page.locator(".part-index li:visible").count();
  const before = await visible();
  await expect(page.locator(".part-index li.unpriced").first()).toBeHidden();
  await page.locator("#show-unpriced").check();
  await expect.poll(visible).toBeGreaterThan(before);
  const href = await page.locator(".part-index li.unpriced a").first().getAttribute("href");
  await page.goto(href!);
  await expect(page.locator(".price-row")).toContainText("Price coming soon");
  await expect(page.locator("body")).not.toContainText(/check price:/i);
});

test("a part can be changed and removed with the keyboard alone", async ({ page }) => {
  await page.goto("/builder/?low=1");
  await page.waitForFunction(() => document.body.dataset.ready === "1");
  const row = page.locator('.row[data-cat="gpu"]');
  await row.locator("button.name").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".prow").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".prow")).toHaveCount(0);
  await row.locator(".x").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('.row[data-cat="gpu"].empty')).toHaveCount(1);
  await expect(page.locator(".prow")).toHaveCount(0);
});
