/** The first minute: where a beginner is sent, what the parts list says, words explained, everything by keyboard. */
import { test, expect, openFlat } from "./fixtures";

test("a first visit: one obvious thing to press, a cheaper PC to look at, and the card goes away for good", async ({ page }) => {
  await openFlat(page, "", false);
  const card = page.locator("#tour");
  await expect(card.locator("h2")).toHaveText("New to this? Start here.");
  await expect(page.getByRole("button", { name: "Build for me" })).toHaveCount(1);
  expect(Number((await page.locator("#total-sum").innerText()).replace(/[$,]/g, ""))).toBeLessThan(1600);
  await page.locator('[data-preset="budget"]').click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.ready === "1");
  await expect(card).toHaveCount(0);
  await expect(page.locator("#part-list")).toContainText("5600X"); // still the build they were on
});

test("from nothing: how far you are, what to look for, and parts you already own", async ({ page }) => {
  await openFlat(page, "#empty");
  await expect(page.locator("#progress")).toContainText("0 of 8 picked");
  const gpu = page.locator('.row[data-cat="gpu"]');
  await gpu.getByRole("button", { name: "I already have one" }).click();
  await expect(gpu).toContainText("You already have this");
  await expect(page.locator("#progress")).toContainText("1 of 8 picked");
  await expect(page.locator("#status-pill")).toContainText("7 parts to go");
  await gpu.getByRole("button", { name: "I need one after all" }).click();
  await expect(page.locator("#status-pill")).toContainText("8 parts to go");
  await page.locator('.row[data-cat="cpu"] .name').click();
  await page.locator('.picker input[type="search"]').fill("9800x3d");
  await page.locator(".prow .n").first().click();
  await expect(page.locator('.row[data-cat="motherboard"] .hint')).toContainText("Pick one that says AM5");
});

test("the CPU's own cooler: nothing is missing, and it costs nothing", async ({ page }) => {
  await openFlat(page, "#empty");
  await page.locator('.row[data-cat="cpu"] .name').click();
  await page.locator('.picker input[type="search"]').fill("5500F");
  await page.locator(".prow .n").first().click();
  const row = page.locator('.row[data-cat="cooler"]');
  await expect(row).toContainText("Comes with the CPU");
  await expect(row.locator(".price")).toHaveText("$0");
});

test("the whole way by keyboard: focus stays inside what's open and comes back to where you were", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const inside = (sel: string) => page.evaluate((s) => !!document.activeElement?.closest(s), sel);
  const name = page.locator('.row[data-cat="gpu"] .name');
  await name.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".picker")).toBeVisible();
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Shift+Tab"); expect(await inside(".picker, #toasts")).toBe(true); }
  await page.keyboard.press("Escape");
  await expect(name).toBeFocused();
  // the part's panel has its own button in the row
  await page.locator('.row[data-cat="gpu"] .det').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#spec-card")).toBeVisible();
  expect(await inside("#spec-card")).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator('.row[data-cat="gpu"] .det')).toBeFocused();
  // a pick, and taking a part out, keep you on that row
  await name.focus();
  await page.keyboard.press("Enter");
  await page.locator(".prow .n").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".picker")).toHaveCount(0);
  expect(await inside('.row[data-cat="gpu"], #fix-bar')).toBe(true);
  await page.locator('.row[data-cat="gpu"] .x').focus();
  await page.keyboard.press("Enter");
  expect(await inside('.row[data-cat="gpu"]')).toBe(true);
  await page.locator('.row[data-cat="ram"] [data-q="1"]').focus();
  await page.keyboard.press("Enter");
  expect(await inside('.row[data-cat="ram"]')).toBe(true);
  // E pulls the PC apart, but not while a list is open
  await name.focus();
  await page.keyboard.press("Enter");
  await page.locator(".picker .close").focus();
  await page.keyboard.press("e");
  await expect(page.locator("#explode")).toHaveAttribute("aria-pressed", "false");
});

test("a word explained: the tip has a name for screen readers and closes with Escape", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  await page.locator('.row[data-cat="cpu"] .term').first().hover();
  await expect(page.locator(".tip")).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(page.locator(".tip")).toHaveCount(0);
  // in the part's panel the same words are buttons Tab can reach
  await page.locator('.row[data-cat="cpu"] .det').click();
  await page.locator("#spec-card .pd-specs > summary").click();
  const term = page.locator("#spec-card .spec-table button.term").first();
  await term.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".tip")).toBeVisible();
  await expect(term).toHaveAttribute("aria-describedby", "tip");
  await page.keyboard.press("Escape");
  await expect(page.locator(".tip")).toHaveCount(0);
  await expect(page.locator("#spec-card")).toBeVisible(); // Escape closed the tip, not the panel
});

test("without JavaScript there is a heading, the list of parts and somewhere to go", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false }), page = await ctx.newPage();
  await page.goto(`${baseURL}/builder/`);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator(".no-js")).toContainText(/needs JavaScript/);
  await expect(page.getByRole("link", { name: /Guides for a first PC/ })).toBeVisible();
  await ctx.close();
});
